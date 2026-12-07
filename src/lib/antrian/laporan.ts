import { z } from 'zod';
import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import { STATUS_TIKET, type StatusTiket } from '../db/skema.ts';
import { teks } from '../teks.ts';
import { waktuLokal } from '../waktu.ts';

export type BarisLaporan = ReturnType<typeof repo.tiketLaporan>[number];

const MAKS_HARI = 366;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

const skemaFilter = z.object({
  dari: z.string().regex(TANGGAL).optional(),
  sampai: z.string().regex(TANGGAL).optional(),
  layanan: z.preprocess((v) => v || undefined, z.coerce.number().int().positive().optional()),
});

/** Report filter from the query string. Defaults to today; a bad filter falls back to it. */
export function bacaFilter(params: URLSearchParams, hariIni: string) {
  const m = skemaFilter.safeParse(Object.fromEntries(params));
  const dasar = { dari: hariIni, sampai: hariIni, layananId: null as number | null };
  if (!m.success) return { ...dasar, galat: teks.laporan.filterSalah };
  let { dari = hariIni, sampai = dari } = m.data;
  if (dari > sampai) [dari, sampai] = [sampai, dari];
  const hari = (Date.parse(sampai) - Date.parse(dari)) / 86_400_000;
  if (!(hari >= 0) || hari >= MAKS_HARI)
    return { ...dasar, galat: teks.laporan.rentang(MAKS_HARI) };
  return { dari, sampai, layananId: m.data.layanan ?? null, galat: null };
}

const rata = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const detikTunggu = (b: BarisLaporan) =>
  b.dipanggilPertama === null ? null : (b.dipanggilPertama - b.dibuatPada.getTime()) / 1000;
const detikLayanan = (b: BarisLaporan) =>
  b.status === 'selesai' && b.mulaiDilayaniPada && b.selesaiPada
    ? (b.selesaiPada.getTime() - b.mulaiDilayaniPada.getTime()) / 1000
    : null;
const ada = <T>(x: T | null): x is T => x !== null;

/**
 * Report figures. Wait = first call - ticket taken. Service = finished - started.
 * No-show = skipped / (finished + skipped). Hours are in the instansi time zone.
 */
export function hitungLaporan(baris: BarisLaporan[], zona: string) {
  const perStatus = Object.fromEntries(STATUS_TIKET.map((s) => [s, 0])) as Record<
    StatusTiket,
    number
  >;
  const perJam = Array<number>(24).fill(0);
  const loket = new Map<string, BarisLaporan[]>();
  for (const b of baris) {
    perStatus[b.status]++;
    perJam[Number(waktuLokal(b.dibuatPada, zona).jam.slice(0, 2))]!++;
    if (b.loket) loket.set(b.loket, [...(loket.get(b.loket) ?? []), b]);
  }
  const hadir = perStatus.selesai + perStatus.dilewati;
  const puncak = Math.max(...perJam);

  return {
    total: baris.length,
    perStatus,
    rataTungguDetik: rata(baris.map(detikTunggu).filter(ada)),
    rataLayananDetik: rata(baris.map(detikLayanan).filter(ada)),
    tidakHadir: hadir ? perStatus.dilewati / hadir : null,
    perJam,
    jamTersibuk: puncak > 0 ? perJam.indexOf(puncak) : null,
    perLoket: [...loket]
      .map(([nama, bs]) => ({
        nama,
        selesai: bs.filter((b) => b.status === 'selesai').length,
        dilewati: bs.filter((b) => b.status === 'dilewati').length,
        rataLayananDetik: rata(bs.map(detikLayanan).filter(ada)),
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true })),
  };
}

export const laporan = (
  q: Kueri,
  instansiId: number,
  zona: string,
  f: ReturnType<typeof bacaFilter>,
) => hitungLaporan(repo.tiketLaporan(q, instansiId, f.dari, f.sampai, f.layananId), zona);

/** "12 mnt 5 dtk"; "–" when there is no data. */
export function formatDurasi(detik: number | null) {
  if (detik === null) return '–';
  const s = Math.round(detik);
  const m = Math.floor(s / 60);
  return m ? `${m} mnt ${s % 60} dtk` : `${s} dtk`;
}

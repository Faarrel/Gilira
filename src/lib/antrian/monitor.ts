import type { EventBus } from '../bus/index.ts';
import type { DataPanggilan } from '../bus/nama.ts';
import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import { waktuLokal } from '../waktu.ts';

/** More loket cards would make the numbers too small to read from across the room. */
export const MAKS_LOKET_MONITOR = 4;

/**
 * Full state of one TV monitor, or null when its token is unknown or revoked.
 * `baru` is set when `event` is a call this monitor should announce.
 */
export function keadaanMonitor(q: Kueri, token: string, event?: EventBus, kini = new Date()) {
  const perangkat = repo.cariPerangkatMonitor(q, token);
  if (!perangkat?.aktif) return null;
  const inst = repo.cariInstansiId(q, perangkat.instansiId)!;
  const atur = repo.cariPengaturanMonitor(q, inst.id);
  const { tanggal } = waktuLokal(kini, inst.zonaWaktu);
  // The chosen lokets, or the first active ones when none are chosen.
  const pilihan = perangkat.loketDitampilkan;
  const loket = repo
    .daftarLoketAktif(q, inst.id)
    .filter((k) => !pilihan.length || pilihan.includes(k.id))
    .slice(0, MAKS_LOKET_MONITOR);
  const loketIds = loket.map((k) => k.id);

  const panggil = event?.nama === 'tiket.dipanggil' ? (event.data as DataPanggilan) : undefined;
  const namaLayanan = new Map(repo.semuaLayanan(q, inst.id).map((l) => [l.id, l.nama]));

  return {
    instansi: {
      nama: inst.nama,
      logoUrl: inst.logoUrl,
      zonaWaktu: inst.zonaWaktu,
    },
    teksBerjalan: atur?.teksBerjalan ?? '',
    tema: atur?.tema ?? 'gelap',
    media: atur?.mediaSamping ?? [],
    /** The latest call: the big card when no announcement is running. */
    terakhir: repo.panggilanTerakhir(q, inst.id, tanggal, loketIds, 1)[0] ?? null,
    /** The shown lokets, each with the ticket it is handling now. */
    loket: loket.map((k) => {
      const t = repo.tiketDiLoket(q, k.id, tanggal);
      return {
        id: k.id,
        nama: k.nama,
        tiket: t
          ? {
              kodeTampil: t.kodeTampil,
              status: t.status as 'dipanggil' | 'dilayani',
              layanan: namaLayanan.get(t.layananId) ?? '',
            }
          : null,
      };
    }),
    baru: panggil && loketIds.includes(panggil.loketId) ? panggil : null,
  };
}

export type KeadaanMonitor = NonNullable<ReturnType<typeof keadaanMonitor>>;

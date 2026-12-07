import type { EventBus } from '../bus/index.ts';
import type { DataPanggilan } from '../bus/nama.ts';
import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import { waktuLokal } from '../waktu.ts';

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
  // An empty list means every layanan.
  const pilihan = perangkat.layananDitampilkan.length ? perangkat.layananDitampilkan : null;
  const tampil = (layananId: number) => !pilihan || pilihan.includes(layananId);

  const panggil = event?.nama === 'tiket.dipanggil' ? (event.data as DataPanggilan) : undefined;

  return {
    instansi: {
      nama: inst.nama,
      logoUrl: inst.logoUrl,
      warnaUtama: inst.warnaUtama,
      zonaWaktu: inst.zonaWaktu,
    },
    teksBerjalan: atur?.teksBerjalan ?? '',
    tema: atur?.tema ?? 'gelap',
    media: atur?.mediaSamping ?? [],
    // [0] is the number on screen now; the rest is the history.
    panggilan: repo.panggilanTerakhir(
      q,
      inst.id,
      tanggal,
      pilihan,
      (atur?.tampilkanRiwayat ?? 5) + 1,
    ),
    menunggu: repo
      .daftarLayananAktif(q, inst.id)
      .filter((l) => tampil(l.id))
      .map((l) => ({ id: l.id, nama: l.nama, jumlah: repo.hitungMenunggu(q, l.id, tanggal) })),
    baru: panggil && tampil(panggil.layananId) ? panggil : null,
  };
}

export type KeadaanMonitor = NonNullable<ReturnType<typeof keadaanMonitor>>;

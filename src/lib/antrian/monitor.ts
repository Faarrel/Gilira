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
  const namaLayanan = new Map(repo.semuaLayanan(q, inst.id).map((l) => [l.id, l.nama]));
  const relasi = repo.semuaRelasiLoket(q, inst.id);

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
    terakhir: repo.panggilanTerakhir(q, inst.id, tanggal, pilihan, 1)[0] ?? null,
    /** Every active loket serving a shown layanan, with the ticket it is handling now. */
    loket: repo
      .daftarLoketAktif(q, inst.id)
      .filter((k) => !pilihan || relasi.some((r) => r.loketId === k.id && tampil(r.layananId)))
      .map((k) => {
        const t = repo.tiketDiLoket(q, k.id, tanggal);
        return {
          id: k.id,
          nama: k.nama,
          tiket:
            t && tampil(t.layananId)
              ? {
                  kodeTampil: t.kodeTampil,
                  status: t.status as 'dipanggil' | 'dilayani',
                  layanan: namaLayanan.get(t.layananId) ?? '',
                }
              : null,
        };
      }),
    baru: panggil && tampil(panggil.layananId) ? panggil : null,
  };
}

export type KeadaanMonitor = NonNullable<ReturnType<typeof keadaanMonitor>>;

import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import type { Instansi } from '../db/skema.ts';
import { waktuLokal } from '../waktu.ts';
import { estimasiDetik } from './estimasi.ts';

/** Open layanan with today's waiting count and the wait a new ticket would face. */
export function ringkasanLayanan(q: Kueri, inst: Instansi, kini = new Date()) {
  const { tanggal } = waktuLokal(kini, inst.zonaWaktu);
  return repo.daftarLayananAktif(q, inst.id).map((l) => {
    const menunggu = repo.hitungMenunggu(q, l.id, tanggal);
    return {
      id: l.id,
      nama: l.nama,
      awalan: l.awalan,
      menunggu,
      estimasiDetik: estimasiDetik(q, l.id, menunggu, inst.waktuLayananDefaultDetik),
    };
  });
}

/**
 * One open layanan for its registration page, with what this visitor needs before taking a
 * number: queue, remaining quota, and the ticket they already hold here. Null if not open.
 */
export function infoLayanan(
  q: Kueri,
  inst: Instansi,
  layananId: number,
  idPengunjung: string | undefined,
  kini = new Date(),
) {
  const l = repo.cariLayanan(q, inst.id, layananId);
  if (!l?.aktif) return null;
  const { tanggal } = waktuLokal(kini, inst.zonaWaktu);
  const menunggu = repo.hitungMenunggu(q, l.id, tanggal);
  const punya = idPengunjung
    ? repo.cariTiketAktif(q, { layananId: l.id, tanggal, idPengunjung, noHp: null })
    : undefined;
  return {
    id: l.id,
    nama: l.nama,
    awalan: l.awalan,
    menunggu,
    estimasiDetik: estimasiDetik(q, l.id, menunggu, inst.waktuLayananDefaultDetik),
    sedangDipanggil: repo.kodeSedangDipanggil(q, l.id, tanggal),
    sisaKuota:
      l.kuotaHarian === null
        ? null
        : Math.max(0, l.kuotaHarian - repo.hitungTerbit(q, l.id, tanggal)),
    tiketSaya: punya ? { kode: punya.kodePublik, kodeTampil: punya.kodeTampil } : null,
  };
}

/** Public view of a ticket. Holds no visitor name or phone. */
export function statusTiket(q: Kueri, kodePublik: string, idPengunjung?: string) {
  const r = repo.cariTiketPublik(q, kodePublik);
  if (!r) return null;
  const { tiket: t } = r;
  const menunggu = t.status === 'menunggu';
  const diDepan = menunggu ? repo.hitungDiDepan(q, t) : 0;
  const diLoket = t.status === 'dipanggil' || t.status === 'dilayani';
  return {
    instansi: r.instansi.slug,
    kode: t.kodePublik,
    kodeTampil: t.kodeTampil,
    layanan: r.layanan.nama,
    status: t.status,
    prioritas: t.prioritas === 1,
    diDepan,
    estimasiDetik: menunggu
      ? estimasiDetik(q, t.layananId, diDepan, r.instansi.defaultDetik)
      : null,
    sedangDipanggil: repo.kodeSedangDipanggil(q, t.layananId, t.tanggalAntrian),
    loket: diLoket ? (r.loket?.nama ?? null) : null,
    milikSaya: idPengunjung !== undefined && idPengunjung === t.idPengunjung,
    /** The ticket this one was transferred to, if any. */
    transferKe: t.transferKeId ? repo.kodeTiket(q, t.transferKeId) : null,
  };
}

export type StatusTiketPublik = NonNullable<ReturnType<typeof statusTiket>>;

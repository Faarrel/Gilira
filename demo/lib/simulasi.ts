// The queue of the static demo, kept in the visitor's browser. Same rules as the server
// (src/lib/antrian): priority first then oldest, one active ticket per visitor and layanan,
// a counter calls nobody new while it still has a called ticket, the same transition table
// and the same wait estimate. State functions are pure, so they are tested without a browser.
import { z } from 'zod';
import { bolehDari, type JenisAksi } from '../../src/lib/antrian/aturan.ts';
import { formatEstimasi, kodeTampil } from '../../src/lib/antrian/format.ts';
import { skemaHp, skemaNama } from '../../src/lib/antrian/masukan.ts';
import { teks } from '../../src/lib/teks.ts';

export type Status = 'menunggu' | 'dipanggil' | 'selesai' | 'dilewati' | 'dibatalkan';

export interface Layanan {
  id: number;
  nama: string;
  awalan: string;
}
export interface Loket {
  id: number;
  nama: string;
  nomor: number;
  layanan: number[];
}
export interface Tiket {
  id: number;
  layananId: number;
  kode: string;
  nomor: number;
  status: Status;
  prioritas: boolean;
  nama: string | null;
  dibuatPada: number;
  dipanggilPada: number | null;
  selesaiPada: number | null;
  loketId: number | null;
  jumlahDipanggil: number;
}
export interface Keadaan {
  versi: 1;
  tiket: Tiket[];
  /** The visitor's own ticket, shown on the phone panel. */
  tiketSaya: number | null;
  /** Increases on every call, so screens can tell a new call (and play it) from a redraw. */
  panggilan: { urut: number; tiketId: number; loketId: number } | null;
}

export const LAYANAN: Layanan[] = [
  { id: 1, nama: 'Pendaftaran', awalan: 'A' },
  { id: 2, nama: 'Farmasi', awalan: 'B' },
  { id: 3, nama: 'Poli Umum', awalan: 'C' },
];
export const LOKET: Loket[] = [
  { id: 1, nama: 'Loket 1', nomor: 1, layanan: [1, 2] },
  { id: 2, nama: 'Loket 2', nomor: 2, layanan: [1, 2] },
  { id: 3, nama: 'Loket 3', nomor: 3, layanan: [3] },
];
const DEFAULT_DETIK = 300; // instansi.waktu_layanan_default_detik
const MENIT = 60_000;
const NAMA = ['Budi', 'Siti Aminah', 'Andi Pratama', 'Dewi Lestari', 'Rina', 'Agus', null, null];

const layanan = (id: number) => LAYANAN.find((l) => l.id === id)!;
export const loket = (id: number) => LOKET.find((l) => l.id === id)!;
const AKTIF: Status[] = ['menunggu', 'dipanggil'];

export class Ditolak extends Error {}

function tiketBaru(
  k: Keadaan,
  layananId: number,
  kini: number,
  data: { nama: string | null; prioritas: boolean },
): Tiket {
  const nomor =
    Math.max(0, ...k.tiket.filter((t) => t.layananId === layananId).map((t) => t.nomor)) + 1;
  return {
    id: Math.max(0, ...k.tiket.map((t) => t.id)) + 1,
    layananId,
    nomor,
    kode: kodeTampil(layanan(layananId).awalan, nomor),
    status: 'menunggu',
    prioritas: data.prioritas,
    nama: data.nama,
    dibuatPada: kini,
    dipanggilPada: null,
    selesaiPada: null,
    loketId: null,
    jumlahDipanggil: 0,
  };
}

/** A fresh demo: a short history (so the estimate has data) and a few people waiting. */
export function keadaanAwal(kini: number): Keadaan {
  let k: Keadaan = { versi: 1, tiket: [], tiketSaya: null, panggilan: null };
  for (const l of LAYANAN) {
    for (let i = 0; i < 6; i++) {
      const t = tiketBaru(k, l.id, kini - (90 - i * 12) * MENIT, { nama: null, prioritas: false });
      const panggil = t.dibuatPada + 2 * MENIT;
      const lok = LOKET.find((x) => x.layanan.includes(l.id))!;
      k.tiket.push({
        ...t,
        status: i === 2 ? 'dilewati' : 'selesai',
        loketId: lok.id,
        dipanggilPada: panggil,
        jumlahDipanggil: 1,
        selesaiPada: i === 2 ? null : panggil + (3 + (i % 3)) * MENIT,
      });
    }
  }
  [1, 2, 1, 3, 2, 1, 3].forEach((id, i) => {
    k = {
      ...k,
      tiket: [
        ...k.tiket,
        tiketBaru(k, id, kini - (14 - i * 2) * MENIT, {
          nama: NAMA[i] ?? null,
          prioritas: i === 4,
        }),
      ],
    };
  });
  return k;
}

const skemaAmbil = z.object({
  layananId: z.number().int(),
  nama: skemaNama,
  noHp: skemaHp,
  prioritas: z.boolean(),
});

/** The visitor takes a number. Throws Ditolak with the same messages as the real form. */
export function ambil(k: Keadaan, masukan: z.input<typeof skemaAmbil>, kini: number): Keadaan {
  const hasil = skemaAmbil.safeParse(masukan);
  if (!hasil.success) {
    const jalur = hasil.error.issues[0]?.path[0];
    throw new Ditolak(jalur === 'noHp' ? teks.ambil.hpTidakValid : teks.ambil.namaTidakValid);
  }
  const m = hasil.data;
  const saya = k.tiket.find((t) => t.id === k.tiketSaya);
  if (saya && saya.layananId === m.layananId && AKTIF.includes(saya.status)) {
    throw new Ditolak(teks.ambil.sudahPunya);
  }
  const t = tiketBaru(k, m.layananId, kini, { nama: m.nama, prioritas: m.prioritas });
  return { ...k, tiket: [...k.tiket, t], tiketSaya: t.id };
}

/** Another (simulated) visitor joins a random layanan. */
export function pengunjungLain(k: Keadaan, kini: number, acak = Math.random): Keadaan {
  const l = LAYANAN[Math.floor(acak() * LAYANAN.length)]!;
  const t = tiketBaru(k, l.id, kini, {
    nama: NAMA[Math.floor(acak() * NAMA.length)] ?? null,
    prioritas: acak() < 0.1,
  });
  return { ...k, tiket: [...k.tiket, t] };
}

/** The visitor cancels their own ticket while it is waiting. */
export function batal(k: Keadaan): Keadaan {
  const t = k.tiket.find((x) => x.id === k.tiketSaya);
  if (!t || t.status !== 'menunggu') throw new Ditolak(teks.ambil.tidakBisaBatal);
  return ganti(k, t.id, { status: 'dibatalkan' });
}

const ganti = (k: Keadaan, id: number, data: Partial<Tiket>): Keadaan => ({
  ...k,
  tiket: k.tiket.map((t) => (t.id === id ? { ...t, ...data } : t)),
});

/** Waiting tickets a counter may call, in calling order. */
export const antrianLoket = (k: Keadaan, loketId: number) =>
  k.tiket
    .filter((t) => t.status === 'menunggu' && loket(loketId).layanan.includes(t.layananId))
    .sort((a, b) => Number(b.prioritas) - Number(a.prioritas) || a.dibuatPada - b.dibuatPada);

export const tiketDiLoket = (k: Keadaan, loketId: number) =>
  k.tiket.find((t) => t.loketId === loketId && t.status === 'dipanggil');

/** One operator action at a counter, like jalankanAksi on the server. */
export function aksi(
  k: Keadaan,
  jenis: JenisAksi,
  loketId: number,
  tiketId: number | null,
  kini: number,
): Keadaan {
  const g = teks.operator.galat;
  const aktif = tiketDiLoket(k, loketId);
  const panggil = (t: Tiket, ulang = false): Keadaan => {
    if (!ulang && aktif) throw new Ditolak(g.masihAktif);
    const urut = (k.panggilan?.urut ?? 0) + 1;
    return {
      ...ganti(k, t.id, {
        status: 'dipanggil',
        loketId,
        dipanggilPada: kini,
        jumlahDipanggil: t.jumlahDipanggil + 1,
      }),
      panggilan: { urut, tiketId: t.id, loketId },
    };
  };
  if (jenis === 'berikutnya') {
    const t = antrianLoket(k, loketId)[0];
    if (!t) throw new Ditolak(g.antrianKosong);
    return panggil(t);
  }
  const t = k.tiket.find((x) => x.id === (tiketId ?? aktif?.id));
  if (!t) throw new Ditolak(g.tiketTidakAda);
  if (!bolehDari(jenis, t.status)) {
    throw new Ditolak(g.transisi(teks.operator.aksi[jenis], teks.status[t.status]));
  }
  if (jenis === 'panggil') {
    if (!loket(loketId).layanan.includes(t.layananId)) throw new Ditolak(g.bukanLayananLoket);
    return panggil(t);
  }
  if (t.loketId !== loketId) throw new Ditolak(g.bukanLoketIni);
  if (jenis === 'ulang') return panggil(t, true);
  if (jenis === 'selesai') return ganti(k, t.id, { status: 'selesai', selesaiPada: kini });
  return ganti(k, t.id, { status: 'dilewati' });
}

/** Tickets ahead of this one in its layanan, by calling order. */
export const diDepan = (k: Keadaan, t: Tiket) =>
  k.tiket.filter(
    (x) =>
      x.layananId === t.layananId &&
      x.status === 'menunggu' &&
      x.id !== t.id &&
      (Number(x.prioritas) > Number(t.prioritas) ||
        (x.prioritas === t.prioritas && x.dibuatPada < t.dibuatPada)),
  ).length;

/** Mean service time of the last 20 finished tickets x people ahead / counters (estimasi.ts). */
export function estimasiDetik(k: Keadaan, layananId: number, depan: number) {
  if (depan <= 0) return 0;
  const durasi = k.tiket
    .filter(
      (t) =>
        t.layananId === layananId && t.status === 'selesai' && t.selesaiPada && t.dipanggilPada,
    )
    .sort((a, b) => b.selesaiPada! - a.selesaiPada!)
    .slice(0, 20)
    .map((t) => (t.selesaiPada! - t.dipanggilPada!) / 1000);
  const rata =
    durasi.length < 5 ? DEFAULT_DETIK : durasi.reduce((a, b) => a + b, 0) / durasi.length;
  const loketAktif = Math.max(1, LOKET.filter((l) => l.layanan.includes(layananId)).length);
  return (rata * depan) / loketAktif;
}
export const estimasi = (k: Keadaan, layananId: number, depan: number) =>
  formatEstimasi(estimasiDetik(k, layananId, depan));

export const menunggu = (k: Keadaan, layananId: number) =>
  k.tiket.filter((t) => t.layananId === layananId && t.status === 'menunggu').length;

/** The ticket called most recently for a layanan, as the phone shows it. */
export const sedangDipanggil = (k: Keadaan, layananId: number) =>
  k.tiket
    .filter((t) => t.layananId === layananId && t.status === 'dipanggil')
    .sort((a, b) => b.dipanggilPada! - a.dipanggilPada!)[0];

export const namaLayanan = (id: number) => layanan(id).nama;

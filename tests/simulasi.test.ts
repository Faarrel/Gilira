import { describe, expect, it } from 'vitest';
import {
  aksi,
  ambil,
  antrianLoket,
  batal,
  diDepan,
  Ditolak,
  estimasiDetik,
  keadaanAwal,
  tiketDiLoket,
  type Keadaan,
} from '../demo/lib/simulasi.ts';

const KINI = Date.UTC(2026, 11, 8, 3, 0);
const kosong = (): Keadaan => ({ versi: 1, tiket: [], tiketSaya: null, panggilan: null });
const ambilA = (k: Keadaan, kini = KINI, data = {}) =>
  ambil(k, { layananId: 1, nama: '', noHp: '', prioritas: false, ...data }, kini);

describe('simulasi demo', () => {
  it('memberi nomor berurutan dengan format kode yang sama', () => {
    let k: Keadaan = ambilA(kosong());
    k = { ...k, tiketSaya: null };
    k = ambilA(k, KINI + 1);
    expect(k.tiket.map((t) => t.kode)).toEqual(['A001', 'A002']);
  });

  it('memakai validasi form yang sama dengan server', () => {
    expect(() => ambilA(kosong(), KINI, { nama: 'x<script>' })).toThrow(Ditolak);
    expect(() => ambilA(kosong(), KINI, { noHp: '+6281234' })).toThrow(/Nomor HP/);
    const k = ambilA(kosong(), KINI, { nama: '  Siti   Aminah ', noHp: '6281234567890' });
    expect(k.tiket[0]).toMatchObject({ nama: 'Siti Aminah' });
  });

  it('menolak tiket aktif kedua di layanan yang sama, tapi boleh setelah selesai', () => {
    const k = ambilA(kosong());
    expect(() => ambilA(k, KINI + 1)).toThrow(Ditolak);
    const selesai = aksi(aksi(k, 'berikutnya', 1, null, KINI + 2), 'selesai', 1, null, KINI + 3);
    expect(ambilA(selesai, KINI + 4).tiket).toHaveLength(2);
  });

  it('memanggil prioritas dulu, lalu yang paling awal', () => {
    let k = kosong();
    for (const [i, prioritas] of [false, false, true].entries()) {
      k = { ...ambilA(k, KINI + i, { prioritas }), tiketSaya: null };
    }
    expect(antrianLoket(k, 1).map((t) => t.kode)).toEqual(['A003', 'A001', 'A002']);
    expect(diDepan(k, k.tiket[1]!)).toBe(2);
  });

  it('melarang memanggil baru selama loket masih punya tiket dipanggil', () => {
    let k: Keadaan = { ...ambilA(kosong()), tiketSaya: null };
    k = ambilA(k, KINI + 1);
    k = aksi(k, 'berikutnya', 1, null, KINI + 2);
    expect(() => aksi(k, 'berikutnya', 1, null, KINI + 3)).toThrow(/Selesaikan/);
    k = aksi(k, 'lewati', 1, null, KINI + 4);
    expect(tiketDiLoket(k, 1)).toBeUndefined();
    expect(k.tiket[0]!.status).toBe('dilewati');
  });

  it('menolak transisi tidak sah dan loket yang tidak melayani layanan itu', () => {
    let k: Keadaan = ambilA(kosong());
    expect(() => aksi(k, 'selesai', 1, k.tiket[0]!.id, KINI)).toThrow(/tidak bisa/);
    expect(() => aksi(k, 'panggil', 3, k.tiket[0]!.id, KINI)).toThrow(/tidak melayani/);
    k = aksi(k, 'berikutnya', 1, null, KINI);
    expect(() => batal(k)).toThrow(Ditolak);
  });

  it('menaikkan nomor urut panggilan, juga saat panggil ulang', () => {
    let k = aksi(ambilA(kosong()), 'berikutnya', 2, null, KINI);
    k = aksi(k, 'ulang', 2, null, KINI + 1);
    expect(k.panggilan).toMatchObject({ urut: 2, loketId: 2 });
    expect(k.tiket[0]).toMatchObject({ jumlahDipanggil: 2, status: 'dipanggil' });
  });

  it('menghitung estimasi seperti server: rata-rata x di depan / jumlah loket', () => {
    expect(estimasiDetik(kosong(), 1, 4)).toBe((300 * 4) / 2);
    const k = keadaanAwal(KINI);
    // History: five finished tickets per layanan of 3, 4, 3, 4, 5 minutes (one skipped).
    expect(estimasiDetik(k, 3, 2)).toBe(((3 + 4 + 3 + 4 + 5) / 5) * 60 * 2);
    expect(k.tiket.filter((t) => t.status === 'menunggu')).toHaveLength(7);
  });
});

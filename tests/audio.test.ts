import { describe, expect, it } from 'vitest';
import { antrianPutar, SEMUA_KLIP, ucapan, urutanKlip } from '../src/lib/audio/audio-caller.ts';

describe('urutanKlip', () => {
  it('membaca kode dan loket angka demi angka', () => {
    expect(urutanKlip('A012', 3)).toEqual([
      'nomor-antrian',
      'huruf-a',
      'angka-0',
      'angka-1',
      'angka-2',
      'silakan-menuju',
      'loket',
      'angka-3',
    ]);
  });

  it('loket di atas 9 dan awalan dua huruf juga dieja', () => {
    expect(urutanKlip('BP1000', 10)).toEqual([
      'nomor-antrian',
      'huruf-b',
      'huruf-p',
      'angka-1',
      'angka-0',
      'angka-0',
      'angka-0',
      'silakan-menuju',
      'loket',
      'angka-1',
      'angka-0',
    ]);
  });

  it('semua klip yang mungkin dipakai ada di daftar muat', () => {
    expect(urutanKlip('AZ0123456789', 9).every((k) => SEMUA_KLIP.includes(k))).toBe(true);
  });
});

it('ucapan cadangan mengikuti kalimat yang sama', () => {
  expect(ucapan(urutanKlip('A012', 3))).toBe(
    'nomor antrian, A, nol, satu, dua, silakan menuju, loket, tiga',
  );
});

describe('antrianPutar', () => {
  const tunda = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it('panggilan berurutan tidak saling menimpa', async () => {
    const antri = antrianPutar();
    const log: string[] = [];
    const putar = (nama: string, ms: number) => async () => {
      log.push(`mulai ${nama}`);
      await tunda(ms);
      log.push(`selesai ${nama}`);
    };
    await Promise.all([antri(putar('A001', 30)), antri(putar('A002', 5)), antri(putar('B001', 1))]);
    expect(log).toEqual([
      'mulai A001',
      'selesai A001',
      'mulai A002',
      'selesai A002',
      'mulai B001',
      'selesai B001',
    ]);
  });

  it('panggilan yang gagal tidak menghentikan antrian', async () => {
    const antri = antrianPutar();
    let jalan = false;
    void antri(async () => {
      throw new Error('rusak');
    });
    await antri(async () => {
      jalan = true;
    });
    expect(jalan).toBe(true);
  });
});

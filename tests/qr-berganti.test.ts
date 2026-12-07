import { describe, expect, it } from 'vitest';
import {
  izinBaru,
  izinSah,
  JENDELA_MS,
  sisaJendelaMs,
  tokenQr,
  tokenQrSah,
  UMUR_IZIN_MS,
} from '../src/lib/antrian/qr-berganti.ts';

const T0 = Date.UTC(2026, 11, 8, 3, 0, 0); // on a window boundary

describe('token QR berganti', () => {
  it('berlaku untuk layanannya sampai 90 detik, lalu basi', () => {
    const tk = tokenQr(1, T0);
    expect(tokenQrSah(tk, 1, T0)).toBe(true);
    expect(tokenQrSah(tk, 1, T0 + 3 * JENDELA_MS - 1)).toBe(true);
    expect(tokenQrSah(tk, 1, T0 + 3 * JENDELA_MS)).toBe(false);
    expect(tokenQrSah(tk, 2, T0)).toBe(false);
    expect(tokenQrSah(tk, 1, T0 - JENDELA_MS)).toBe(false); // from the future
  });

  it('berganti tiap jendela dan menolak token buatan', () => {
    expect(tokenQr(1, T0)).not.toBe(tokenQr(1, T0 + JENDELA_MS));
    expect(tokenQr(1, T0)).toBe(tokenQr(1, T0 + JENDELA_MS - 1));
    const [j] = tokenQr(1, T0).split('.');
    expect(tokenQrSah(`${j}.palsu`, 1, T0)).toBe(false);
    expect(tokenQrSah('', 1, T0)).toBe(false);
    expect(sisaJendelaMs(T0 + 1000)).toBe(JENDELA_MS - 1000);
  });

  it('izin berlaku 10 menit untuk satu layanan dan tidak bisa diubah', () => {
    const izin = izinBaru(1, T0);
    expect(izinSah(izin, 1, T0 + UMUR_IZIN_MS - 1)).toBe(true);
    expect(izinSah(izin, 1, T0 + UMUR_IZIN_MS)).toBe(false);
    expect(izinSah(izin, 2, T0)).toBe(false);
    expect(izinSah(izin.replace(/^1\./, '2.'), 2, T0)).toBe(false);
    expect(izinSah(undefined, 1, T0)).toBe(false);
  });
});

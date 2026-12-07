import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatSlug } from '../src/lib/antrian/format.ts';
import { apakahWebp, bacaUnggahan, hapusUnggahan, simpanLogo } from '../src/lib/unggahan.ts';

let folder: string;
const asli = process.env.DATABASE_PATH;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'gilira-'));
  process.env.DATABASE_PATH = join(folder, 'gilira.db');
});
afterAll(() => {
  process.env.DATABASE_PATH = asli;
  rmSync(folder, { recursive: true, force: true });
});

const webp = new Uint8Array([...'RIFF\0\0\0\0WEBPVP8 '].map((c) => c.charCodeAt(0)));

describe('unggahan logo', () => {
  it('hanya menerima WebP', () => {
    expect(apakahWebp(webp)).toBe(true);
    expect(apakahWebp(new TextEncoder().encode('<svg onload=alert(1)>'))).toBe(false);
    expect(apakahWebp(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });

  it('menyimpan dengan nama acak, membaca, lalu menghapus', () => {
    const url = simpanLogo(1, webp);
    expect(url).toMatch(/^\/unggahan\/logo-1-[a-f0-9]{16}\.webp$/);
    const nama = url.split('/').pop()!;
    expect(bacaUnggahan(nama)).toEqual(Buffer.from(webp));
    hapusUnggahan(url);
    expect(bacaUnggahan(nama)).toBeNull();
    hapusUnggahan('https://contoh.id/logo.png'); // external logos are left alone
  });

  it('menolak nama di luar folder unggahan', () => {
    expect(bacaUnggahan('../gilira.db')).toBeNull();
    expect(bacaUnggahan('logo-1-zz.webp')).toBeNull();
  });
});

it('alamat dari nama layanan', () => {
  expect(buatSlug('Poli Gigi & Mulut')).toBe('poli-gigi-mulut');
  expect(buatSlug('  Pendaftaran  BPJS ')).toBe('pendaftaran-bpjs');
  expect(buatSlug('Kesehatan Ibu–Anak (KIA)')).toBe('kesehatan-ibu-anak-kia');
  expect(buatSlug('Café')).toBe('cafe');
  expect(buatSlug('***')).toBe('');
});

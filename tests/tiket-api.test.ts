import type { APIContext } from 'astro';
import { beforeAll, expect, it } from 'vitest';
import { migrasi } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import { COOKIE_IZIN, izinBaru } from '../src/lib/antrian/qr-berganti.ts';

process.env.DATABASE_PATH = ':memory:';
process.env.IP_KIOSK = '10.0.0.5, 10.0.0.6';

let POST: typeof import('../src/pages/api/tiket/index.ts').POST;

let db: typeof import('../src/lib/db/app.ts').db;

beforeAll(async () => {
  ({ db } = await import('../src/lib/db/app.ts'));
  ({ POST } = await import('../src/pages/api/tiket/index.ts'));
  migrasi(db);
  seed(db);
  repo.ubahInstansi(db, 1, { modePendaftaran: 'buka' });
});

const dihapus: string[] = [];

/** One ticket request from `ip`, each with a fresh visitor (no cookie). */
const ambil = async (ip: string, layananId = 1, izin?: string, kiosk?: unknown) => {
  const request = new Request('http://localhost/api/tiket', {
    method: 'POST',
    body: JSON.stringify({ instansi: 'contoh', layananId, kiosk }),
  });
  const cookies = {
    get: (n: string) => (n === COOKIE_IZIN && izin ? { value: izin } : undefined),
    set: () => {},
    delete: (n: string) => dihapus.push(n),
  };
  const respons = await POST({ request, cookies, clientAddress: ip } as unknown as APIContext);
  return respons.status;
};

it('membatasi 3 nomor per menit per IP, kecuali IP kiosk', async () => {
  expect([await ambil('1.1.1.1'), await ambil('1.1.1.1'), await ambil('1.1.1.1')]).toEqual([
    201, 201, 201,
  ]);
  expect(await ambil('1.1.1.1')).toBe(429);
  expect(await ambil('2.2.2.2')).toBe(201); // another address is not affected
  for (let i = 0; i < 5; i++) expect(await ambil('10.0.0.5')).toBe(201);
});

it('wajib QR: tanpa izin pindaian ditolak, izin layanan lain ditolak, kiosk bebas', async () => {
  repo.ubahInstansi(db, 1, { wajibQr: true });
  try {
    expect(await ambil('3.3.3.1')).toBe(403);
    expect(await ambil('3.3.3.2', 1, izinBaru(2))).toBe(403);
    dihapus.length = 0;
    expect(await ambil('3.3.3.3', 1, izinBaru(1))).toBe(201);
    expect(dihapus).toEqual([COOKIE_IZIN]); // one scan, one number
    expect(await ambil('10.0.0.6')).toBe(201);
  } finally {
    repo.ubahInstansi(db, 1, { wajibQr: false });
  }
});

it('kiosk hanya dengan token perangkat buatan admin, untuk layanannya sendiri', async () => {
  const { token } = repo.tambahPerangkatMonitor(db, {
    instansiId: 1,
    nama: 'Kiosk lobi',
    jenis: 'kiosk',
    token: 'token-kiosk-uji',
    layananDitampilkan: [1],
  });
  repo.ubahInstansi(db, 1, { wajibQr: true });
  try {
    // Token valid: no QR scan needed, no per-IP limit.
    for (let i = 0; i < 5; i++) expect(await ambil('4.4.4.4', 1, undefined, token)).toBe(201);
    // The old flag, a made-up token, or a layanan this kiosk does not offer: a plain visitor.
    expect(await ambil('4.4.4.5', 1, undefined, true)).toBe(403);
    expect(await ambil('4.4.4.6', 1, undefined, 'palsu')).toBe(403);
    expect(await ambil('4.4.4.7', 2, undefined, token)).toBe(403);
    // A revoked kiosk stops working.
    const kiosk = repo.semuaPerangkatMonitor(db, 1, 'kiosk')[0]!;
    repo.ubahPerangkatMonitor(db, 1, kiosk.id, { aktif: false });
    expect(await ambil('4.4.4.8', 1, undefined, token)).toBe(403);
  } finally {
    repo.ubahInstansi(db, 1, { wajibQr: false });
  }
});

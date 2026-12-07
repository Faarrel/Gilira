import type { APIContext } from 'astro';
import { beforeAll, expect, it } from 'vitest';
import { migrasi } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';

process.env.DATABASE_PATH = ':memory:';
process.env.IP_KIOSK = '10.0.0.5, 10.0.0.6';

let POST: typeof import('../src/pages/api/tiket/index.ts').POST;

beforeAll(async () => {
  const { db } = await import('../src/lib/db/app.ts');
  ({ POST } = await import('../src/pages/api/tiket/index.ts'));
  migrasi(db);
  seed(db);
  repo.ubahInstansi(db, 1, { modePendaftaran: 'buka' });
});

/** One ticket request from `ip`, each with a fresh visitor (no cookie). */
const ambil = async (ip: string, layananId = 1) => {
  const request = new Request('http://localhost/api/tiket', {
    method: 'POST',
    body: JSON.stringify({ instansi: 'contoh', layananId }),
  });
  const cookies = { get: () => undefined, set: () => {} };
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

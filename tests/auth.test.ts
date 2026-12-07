import type { APIContext } from 'astro';
import { beforeAll, describe, expect, it } from 'vitest';
import { peranUntuk } from '../src/lib/auth/akses.ts';
import { buatAdmin } from '../src/lib/auth/buat-admin.ts';
import { hashPassword } from '../src/lib/auth/password.ts';
import { buatSesi, periksaSesi, UMUR_SESI_MS } from '../src/lib/auth/sesi.ts';
import { buatPembatas } from '../src/lib/batas-laju.ts';
import { migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import type { Peran } from '../src/lib/db/skema.ts';
import { asalSah, ipKlien } from '../src/lib/http.ts';

process.env.DATABASE_PATH = ':memory:';

let db: Db;
let onRequest: typeof import('../src/middleware.ts').onRequest;
let masuk: typeof import('../src/pages/api/auth/masuk.ts').POST;
const idPengguna = {} as Record<Peran, number>;

beforeAll(async () => {
  // Imported after DATABASE_PATH is set so the shared connection is in memory.
  ({ db } = await import('../src/lib/db/app.ts'));
  ({ onRequest } = await import('../src/middleware.ts'));
  ({ POST: masuk } = await import('../src/pages/api/auth/masuk.ts'));
  migrasi(db);
  seed(db);
  repo.tambahInstansi(db, { slug: 'lain', nama: 'Instansi Lain' });
  const hash = await hashPassword('rahasia-123');
  for (const peran of ['admin', 'supervisor', 'operator'] as const) {
    idPengguna[peran] = repo.tambahPengguna(db, {
      instansiId: 1,
      nama: peran,
      username: peran,
      hashPassword: hash,
      peran,
    }).id;
  }
});

function konteks(pola: string, opsi: { token?: string; slug?: string; request?: Request } = {}) {
  const cookie = new Map<string, string>();
  if (opsi.token) cookie.set('gilira_sesi', opsi.token);
  return {
    routePattern: pola,
    params: { instansi: opsi.slug ?? 'contoh' },
    request: opsi.request ?? new Request('http://localhost/'),
    clientAddress: '10.0.0.1',
    locals: {},
    cookies: {
      get: (k: string) => (cookie.has(k) ? { value: cookie.get(k)! } : undefined),
      set: (k: string, v: string) => cookie.set(k, v),
      delete: (k: string) => cookie.delete(k),
    },
    redirect: (ke: string) => new Response(null, { status: 302, headers: { Location: ke } }),
  } as unknown as APIContext;
}

const lewat = (ctx: APIContext) => onRequest(ctx, async () => new Response('ok'));
const tokenUntuk = (peran: Peran) => buatSesi(db, idPengguna[peran]).token;

describe('middleware', () => {
  it('menutup halaman admin dan operator untuk yang belum masuk', async () => {
    for (const area of ['admin', 'operator']) {
      const halaman = await lewat(konteks(`/[instansi]/${area}`));
      expect(halaman.status).toBe(302);
      expect(halaman.headers.get('Location')).toBe('/contoh/masuk');
      expect((await lewat(konteks(`/api/${area}/x`))).status).toBe(401);
    }
  });

  it.each([
    ['admin', '/[instansi]/admin', 200],
    ['admin', '/[instansi]/operator', 302],
    ['admin', '/api/operator/aksi', 403],
    ['supervisor', '/[instansi]/admin', 302],
    ['supervisor', '/[instansi]/admin/laporan', 200],
    ['supervisor', '/api/admin/laporan/csv', 200],
    ['supervisor', '/api/admin/laporan', 200],
    ['supervisor', '/api/admin', 403],
    ['operator', '/api/admin/laporan', 403],
    ['supervisor', '/[instansi]/operator', 200],
    ['operator', '/[instansi]/operator', 200],
    ['operator', '/[instansi]/admin', 302],
    ['operator', '/[instansi]/admin/laporan', 302],
    ['operator', '/api/admin/layanan', 403],
  ] as const)('%s pada %s -> %i', async (peran, pola, status) => {
    expect((await lewat(konteks(pola, { token: tokenUntuk(peran) }))).status).toBe(status);
  });

  it('mengarahkan peran yang salah ke halaman awalnya sendiri', async () => {
    const ke = async (peran: Peran, pola: string) =>
      (await lewat(konteks(pola, { token: tokenUntuk(peran) }))).headers.get('Location');
    expect(await ke('admin', '/[instansi]/operator')).toBe('/contoh/admin');
    expect(await ke('operator', '/[instansi]/admin')).toBe('/contoh/operator');
    expect(await ke('supervisor', '/[instansi]/admin/pengguna')).toBe('/contoh/operator');
  });

  it('menolak sesi dari instansi lain dan slug yang tidak ada', async () => {
    const token = tokenUntuk('admin');
    expect((await lewat(konteks('/[instansi]/admin', { token, slug: 'lain' }))).status).toBe(302);
    expect((await lewat(konteks('/[instansi]/admin', { token, slug: 'tiada' }))).status).toBe(404);
  });

  it('menolak POST dengan Origin asing atau kosong', async () => {
    const post = (headers: Record<string, string>) =>
      lewat(
        konteks('/api/auth/keluar', {
          request: new Request('http://localhost/', { method: 'POST', headers }),
        }),
      );
    expect((await post({ host: 'a.test', origin: 'http://jahat.test' })).status).toBe(403);
    expect((await post({ host: 'a.test' })).status).toBe(403);
    expect((await post({ host: 'a.test', origin: 'null' })).status).toBe(403);
    const lan = { host: '192.168.1.5:4321', origin: 'http://192.168.1.5:4321' };
    expect((await post(lan)).status).toBe(200);
  });
});

describe('sesi', () => {
  it('diperpanjang saat aktif, lalu kedaluwarsa', () => {
    const t0 = new Date('2026-12-07T00:00:00Z');
    const jam = (n: number) => new Date(t0.getTime() + n * 3_600_000);
    const { token } = buatSesi(db, idPengguna.operator, t0);
    expect(periksaSesi(db, token, jam(0.5))?.diperpanjang).toBeNull();
    expect(periksaSesi(db, token, jam(11))?.diperpanjang).toEqual(
      new Date(jam(11).getTime() + UMUR_SESI_MS),
    );
    expect(periksaSesi(db, token, jam(22))).not.toBeNull();
    expect(periksaSesi(db, token, jam(40))).toBeNull();
    expect(periksaSesi(db, 'token-asing')).toBeNull();
  });
});

describe('POST /api/auth/masuk', () => {
  const coba = (ip: string, username: string, password: string) =>
    masuk({
      ...konteks('/api/auth/masuk', {
        request: new Request('http://localhost/', {
          method: 'POST',
          body: JSON.stringify({ instansi: 'contoh', username, password }),
        }),
      }),
      clientAddress: ip,
    } as APIContext) as Promise<Response>;

  it('memberi tujuan sesuai peran dan menolak password salah', async () => {
    const ok = await coba('1.1.1.1', ' Admin ', 'rahasia-123');
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ tujuan: '/contoh/admin' });
    expect((await coba('1.1.1.1', 'admin', 'salah')).status).toBe(401);
    expect((await coba('1.1.1.1', 'tiada', 'rahasia-123')).status).toBe(401);
  });

  it('membatasi 5 percobaan per IP dan per akun', async () => {
    for (let i = 0; i < 5; i++) await coba('2.2.2.2', `x${i}`, 'salah');
    expect((await coba('2.2.2.2', 'operator', 'rahasia-123')).status).toBe(429);
    for (let i = 0; i < 5; i++) await coba(`3.3.3.${i}`, 'supervisor', 'salah');
    expect((await coba('3.3.3.9', 'supervisor', 'rahasia-123')).status).toBe(429);
  });
});

describe('lain-lain', () => {
  it('pembatas membuka lagi setelah jendela lewat', () => {
    const boleh = buatPembatas(1, 1000);
    expect([boleh('a', 0), boleh('a', 500), boleh('a', 1001)]).toEqual([true, false, true]);
  });

  it('X-Forwarded-For hanya dipercaya dengan TRUST_PROXY', () => {
    const ctx = {
      clientAddress: '127.0.0.1',
      request: new Request('http://localhost/', {
        headers: { 'x-forwarded-for': 'palsu, 9.9.9.9' },
      }),
    };
    expect(ipKlien(ctx)).toBe('127.0.0.1');
    process.env.TRUST_PROXY = '1';
    expect(ipKlien(ctx)).toBe('9.9.9.9');
    delete process.env.TRUST_PROXY;
    expect(asalSah(ctx.request)).toBe(false);
  });

  it('buatAdmin membuat instansi baru dan menolak password pendek atau username ganda', async () => {
    const data = { instansi: 'baru', username: 'bos', nama: 'Bos', password: 'rahasia-123' };
    await expect(buatAdmin(db, data)).rejects.toThrow('--nama-instansi');
    await expect(buatAdmin(db, { ...data, password: 'pendek' })).rejects.toThrow();
    await buatAdmin(db, { ...data, namaInstansi: 'Baru' });
    await expect(buatAdmin(db, data)).rejects.toThrow('sudah dipakai');
    expect(peranUntuk('/[instansi]/administrasi')).toBeNull();
  });
});

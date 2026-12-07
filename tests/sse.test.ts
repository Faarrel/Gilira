import type { APIContext } from 'astro';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ambilTiket } from '../src/lib/antrian/ambil.ts';
import { eventAksi, jalankanAksi } from '../src/lib/antrian/operator.ts';
import { buatSesi } from '../src/lib/auth/sesi.ts';
import { buatBusLokal, kabarkan } from '../src/lib/bus/index.ts';
import { migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import * as s from '../src/lib/db/skema.ts';

process.env.DATABASE_PATH = ':memory:';

let db: Db;
let GET: typeof import('../src/pages/api/stream.ts').GET;
let token: string;
let penggunaId: number;

beforeAll(async () => {
  ({ db } = await import('../src/lib/db/app.ts'));
  ({ GET } = await import('../src/pages/api/stream.ts'));
  migrasi(db);
  seed(db);
  token = db.select().from(s.perangkatMonitor).get()!.token;
  penggunaId = repo.tambahPengguna(db, {
    instansiId: 1,
    nama: 'Op',
    username: 'op',
    hashPassword: 'x',
    peran: 'operator',
  }).id;
});

function buka(query: string, sesi?: string) {
  const ac = new AbortController();
  const url = new URL(`http://localhost/api/stream?${query}`);
  const respons = GET({
    url,
    request: new Request(url, { signal: ac.signal }),
    cookies: { get: () => (sesi ? { value: sesi } : undefined) },
  } as unknown as APIContext) as Response;
  const reader = respons.body?.getReader();
  const dec = new TextDecoder();
  /** Next SSE message as { id, event, data }, or null once the stream has ended. */
  const berikut = async () => {
    const { value, done } = await reader!.read();
    if (done) return null;
    const teks = dec.decode(value);
    const f = Object.fromEntries(
      teks
        .trim()
        .split('\n')
        .map((b) => [b.slice(0, b.indexOf(':')), b.slice(b.indexOf(':') + 2)]),
    );
    return { id: Number(f.id), event: f.event, data: JSON.parse(f.data!) };
  };
  return { respons, berikut, putus: () => ac.abort() };
}

describe('bus', () => {
  it('mengirim ke pelanggan dengan id naik, dan berhenti setelah lepas', () => {
    const bus = buatBusLokal();
    const diterima: number[] = [];
    const lepas = bus.subscribe('a', (e) => diterima.push(e.id));
    bus.publish('a', { nama: 'tiket.dibuat', data: {} });
    bus.publish('b', { nama: 'tiket.dibuat', data: {} });
    bus.publish('a', { nama: 'tiket.dibuat', data: {} });
    lepas();
    bus.publish('a', { nama: 'tiket.dibuat', data: {} });
    expect(diterima).toEqual([1, 3]);
    expect(bus.idTerakhir()).toBe(4);
  });

  it('pelanggan yang gagal tidak menggagalkan pengirim', () => {
    const bus = buatBusLokal();
    const galat = vi.spyOn(console, 'error').mockImplementation(() => {});
    const lain = vi.fn();
    bus.subscribe('a', () => {
      throw new Error('rusak');
    });
    bus.subscribe('a', lain);
    expect(() => bus.publish('a', { nama: 'tiket.dibuat', data: {} })).not.toThrow();
    expect(lain).toHaveBeenCalledOnce();
    galat.mockRestore();
  });
});

describe('GET /api/stream', () => {
  it('monitor: snapshot saat tersambung, lalu panggilan baru, lalu bersih saat putus', async () => {
    const a = buka(`jenis=monitor&token=${token}`);
    expect(a.respons.headers.get('content-type')).toMatch(/text\/event-stream/);
    expect(a.respons.headers.get('x-accel-buffering')).toBe('no');
    const snapshot = await a.berikut();
    expect(snapshot).toMatchObject({ event: 'snapshot', data: { terakhir: null, baru: null } });

    const inst = repo.cariInstansi(db, 'contoh')!;
    const tiket = ambilTiket(
      db,
      inst,
      { layananId: 1, nama: null, noHp: null, prioritas: false, idPengunjung: 'p' },
      new Date('2026-12-07T09:00:00+07:00'),
    );
    kabarkan(1, 'tiket.dibuat', { tiketId: tiket.id, layananId: 1 });
    expect((await a.berikut())?.event).toBe('tiket.dibuat');

    const aksi = { aksi: 'berikutnya', loketId: 2 } as const;
    const kini = new Date('2026-12-07T09:01:00+07:00');
    vi.setSystemTime(kini); // keadaanMonitor reads "today" from the clock
    const dipanggil = jalankanAksi(db, { instansiId: 1, penggunaId }, aksi, kini);
    const e = eventAksi(db, 1, aksi, dipanggil);
    kabarkan(1, e.nama, e.data);
    const pesan = await a.berikut();
    expect(pesan).toMatchObject({
      event: 'tiket.dipanggil',
      data: {
        baru: {
          kodeTampil: 'A001',
          layanan: 'Pendaftaran',
          loketId: 2,
          loket: 'Loket 2',
          nomorLoket: 2,
          jenis: 'baru',
        },
        terakhir: { kodeTampil: 'A001', loketId: 2, loket: 'Loket 2' },
        // Every counter has its own card; only Loket 2 is handling a ticket.
        loket: [
          { id: 1, nama: 'Loket 1', tiket: null },
          {
            id: 2,
            nama: 'Loket 2',
            tiket: { kodeTampil: 'A001', status: 'dipanggil', layanan: 'Pendaftaran' },
          },
        ],
      },
    });
    expect(pesan!.id).toBeGreaterThan(snapshot!.id);

    a.putus();
    expect(await a.berikut()).toBeNull();
    vi.useRealTimers();
  });

  it('menutup aliran monitor saat tokennya dicabut', async () => {
    const a = buka(`jenis=monitor&token=${token}`);
    await a.berikut();
    db.update(s.perangkatMonitor)
      .set({ aktif: false })
      .where(eq(s.perangkatMonitor.token, token))
      .run();
    kabarkan(1, 'pengaturan.diubah', {});
    expect(await a.berikut()).toBeNull();
    expect(buka(`jenis=monitor&token=${token}`).respons.status).toBe(404);
  });

  it('daftar: mengabarkan saat pendaftaran dibuka atau ditutup', async () => {
    repo.ubahInstansi(db, 1, { modePendaftaran: 'buka' });
    const a = buka('jenis=daftar&instansi=contoh');
    expect(await a.berikut()).toMatchObject({ event: 'snapshot', data: { buka: true } });
    repo.ubahInstansi(db, 1, { modePendaftaran: 'tutup' });
    kabarkan(1, 'pengaturan.diubah', {});
    expect(await a.berikut()).toMatchObject({ event: 'pengaturan.diubah', data: { buka: false } });
    a.putus();
  });

  it('menolak tiket asing, operator tanpa sesi, dan jenis yang tidak dikenal', () => {
    expect(buka('jenis=daftar&instansi=tidakada').respons.status).toBe(404);
    expect(buka('jenis=tiket&kode=tidakada').respons.status).toBe(404);
    expect(buka('jenis=operator').respons.status).toBe(401);
    const admin = repo.tambahPengguna(db, {
      instansiId: 1,
      nama: 'Adm',
      username: 'adm',
      hashPassword: 'x',
      peran: 'admin',
    });
    expect(buka('jenis=operator', buatSesi(db, admin.id).token).respons.status).toBe(403);
    expect(buka('jenis=apa').respons.status).toBe(400);
  });
});

describe('operator terikat satu loket', () => {
  it('memakai loket akun, bukan loket dari permintaan, dan menutup aliran saat loket diganti', async () => {
    const sesi = buatSesi(db, penggunaId).token;
    repo.ubahPengguna(db, 1, penggunaId, { loketId: null });
    expect(buka('jenis=operator', sesi).respons.status).toBe(404); // no counter yet

    repo.ubahPengguna(db, 1, penggunaId, { loketId: 1 });
    const a = buka('jenis=operator&loket=2', sesi);
    expect(await a.berikut()).toMatchObject({ event: 'snapshot', data: { loket: { id: 1 } } });

    // The action API ignores a counter in the body as well.
    const { POST } = await import('../src/pages/api/operator/aksi.ts');
    const pengguna = { id: penggunaId, instansiId: 1, loketId: 1 };
    const aksi = (body: object, p: object = pengguna) =>
      POST({
        request: new Request('http://localhost/', { method: 'POST', body: JSON.stringify(body) }),
        locals: { pengguna: p },
      } as unknown as APIContext) as Promise<Response>;
    const r = await aksi({ aksi: 'berikutnya', loketId: 2 });
    expect((await r.json()).data.loket.id).toBe(1);
    expect((await aksi({ aksi: 'berikutnya' }, { ...pengguna, loketId: null })).status).toBe(403);

    repo.ubahPengguna(db, 1, penggunaId, { loketId: 2 });
    kabarkan(1, 'pengaturan.diubah', {});
    // The stream may still carry the action's own event before it notices the new counter.
    let pesan = await a.berikut();
    while (pesan) pesan = await a.berikut();
    expect(pesan).toBeNull();
  });
});

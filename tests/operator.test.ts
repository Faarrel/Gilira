import { eq } from 'drizzle-orm';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { beforeEach, describe, expect, it } from 'vitest';
import { ambilTiket } from '../src/lib/antrian/ambil.ts';
import { Ditolak } from '../src/lib/antrian/galat.ts';
import { statusTiket } from '../src/lib/antrian/info.ts';
import {
  BOLEH_DARI,
  dataOperator,
  jalankanAksi,
  type Aksi,
  type JenisAksi,
} from '../src/lib/antrian/operator.ts';
import { bukaDb, migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import * as s from '../src/lib/db/skema.ts';

/** 2026-12-07 is a Monday; the seed opens 08:00-16:00. */
const senin = (jam: string) => new Date(`2026-12-07T${jam}:00+07:00`);

let db: Db;
let penggunaId: number;
let n = 0;

function siapkan(path = ':memory:') {
  const baru = bukaDb(path);
  migrasi(baru);
  seed(baru); // layanan A = 1, B = 2; Loket 1 and 2 serve both
  const op = repo.tambahPengguna(baru, {
    instansiId: 1,
    nama: 'Operator',
    username: 'op',
    hashPassword: 'x',
    peran: 'operator',
  });
  return { db: baru, penggunaId: op.id };
}

beforeEach(() => ({ db, penggunaId } = siapkan()));

const inst = () => repo.cariInstansi(db, 'contoh')!;
const ambil = (m: { layananId?: number; prioritas?: boolean } = {}, kini = senin('09:00')) =>
  ambilTiket(
    db,
    inst(),
    {
      layananId: m.layananId ?? 1,
      nama: null,
      noHp: null,
      prioritas: m.prioritas ?? false,
      idPengunjung: `p${++n}`,
    },
    kini,
  );

type TanpaLoket<T> = T extends unknown ? Omit<T, 'loketId'> : never;
const aksi = (a: TanpaLoket<Aksi>, loketId = 1, kini = senin('09:10')) =>
  jalankanAksi(db, { instansiId: 1, penggunaId }, { ...a, loketId } as Aksi, kini);

function ditolak(f: () => unknown) {
  try {
    f();
  } catch (e) {
    if (e instanceof Ditolak) return e;
    throw e;
  }
  throw new Error('tidak ditolak');
}

const tiket = (id: number) => repo.cariTiket(db, 1, id)!;
const set = (id: number, data: Partial<s.Tiket>) =>
  db.update(s.tiket).set(data).where(eq(s.tiket.id, id)).run();

describe('panggil berikutnya', () => {
  it('mendahulukan prioritas, lalu yang paling awal, di semua layanan loket', () => {
    db.update(s.instansi).set({ prioritasAktif: true }).run();
    const [a1, b1, a2] = [ambil(), ambil({ layananId: 2 }), ambil({ prioritas: true })];
    const urutan = [];
    for (let i = 0; i < 3; i++) {
      const t = aksi({ aksi: 'berikutnya' });
      urutan.push(t.id);
      aksi({ aksi: 'lewati', tiketId: t.id });
    }
    expect(urutan).toEqual([a2.id, a1.id, b1.id]);
    expect(ditolak(() => aksi({ aksi: 'berikutnya' })).status).toBe(404);
  });

  it('hanya mengambil layanan yang dilayani loket', () => {
    db.delete(s.loketLayanan).where(eq(s.loketLayanan.loketId, 2)).run();
    db.insert(s.loketLayanan).values({ loketId: 2, layananId: 2 }).run();
    const a = ambil();
    const b = ambil({ layananId: 2 });
    expect(aksi({ aksi: 'berikutnya' }, 2).id).toBe(b.id);
    expect(ditolak(() => aksi({ aksi: 'panggil', tiketId: a.id }, 2)).status).toBe(403);
  });

  it('mengisi loket, waktu, jumlah panggil, dan mencatat panggilan', () => {
    const a = ambil();
    const t = aksi({ aksi: 'berikutnya' }, 2);
    expect(t).toMatchObject({ id: a.id, status: 'dipanggil', loketId: 2, jumlahDipanggil: 1 });
    expect(t.dipanggilPada).toEqual(senin('09:10'));
    const log = db.select().from(s.panggilan).all();
    expect(log).toMatchObject([{ tiketId: a.id, loketId: 2, penggunaId, jenis: 'baru' }]);
  });

  it('menolak panggilan baru selama loket masih punya tiket dipanggil atau dilayani', () => {
    const [a] = [ambil(), ambil()];
    aksi({ aksi: 'berikutnya' });
    expect(ditolak(() => aksi({ aksi: 'berikutnya' })).message).toMatch(/Selesaikan/);
    aksi({ aksi: 'mulai', tiketId: a.id });
    expect(ditolak(() => aksi({ aksi: 'berikutnya' })).message).toMatch(/Selesaikan/);
    aksi({ aksi: 'selesai', tiketId: a.id });
    expect(aksi({ aksi: 'berikutnya' }).status).toBe('dipanggil');
  });

  it('menolak loket nonaktif atau milik instansi lain', () => {
    ambil();
    db.update(s.loket).set({ aktif: false }).where(eq(s.loket.id, 1)).run();
    expect(ditolak(() => aksi({ aksi: 'berikutnya' })).status).toBe(404);
    expect(ditolak(() => aksi({ aksi: 'berikutnya' }, 99)).status).toBe(404);
  });
});

describe('aksi pada tiket aktif', () => {
  it('mencatat waktu mulai dan selesai', () => {
    const a = ambil();
    aksi({ aksi: 'berikutnya' });
    aksi({ aksi: 'mulai', tiketId: a.id }, 1, senin('09:11'));
    const t = aksi({ aksi: 'selesai', tiketId: a.id }, 1, senin('09:15'));
    expect(t).toMatchObject({ status: 'selesai', mulaiDilayaniPada: senin('09:11') });
    expect(t.selesaiPada).toEqual(senin('09:15'));
  });

  it('panggil ulang menaikkan hitungan dan memberi peringatan setelah melewati batas', () => {
    const a = ambil();
    aksi({ aksi: 'berikutnya' });
    for (let i = 0; i < 3; i++) aksi({ aksi: 'ulang', tiketId: a.id });
    expect(dataOperator(db, 1, 1, senin('09:10'))!.aktif!.batasUlang).toBe(false);
    aksi({ aksi: 'ulang', tiketId: a.id });
    const d = dataOperator(db, 1, 1, senin('09:10'))!;
    expect(d.aktif).toMatchObject({ jumlahDipanggil: 5, batasUlang: true });
    const jenis = db
      .select()
      .from(s.panggilan)
      .all()
      .map((p) => p.jenis);
    expect(jenis).toEqual(['baru', 'ulang', 'ulang', 'ulang', 'ulang']);
  });

  it('menghitung statistik loket: menunggu, sedang dipanggil atau dilayani, selesai hari ini', () => {
    const a = ambil({}, senin('09:00'));
    ambil({ layananId: 2 }, senin('09:01'));
    ambil({}, senin('09:02'));
    aksi({ aksi: 'berikutnya' });
    aksi({ aksi: 'mulai', tiketId: a.id });
    aksi({ aksi: 'selesai', tiketId: a.id });
    aksi({ aksi: 'berikutnya' }, 2); // the other counter's call counts as "being served" here too
    const d = dataOperator(db, 1, 1, senin('09:10'))!;
    expect(d.statistik).toEqual({ menunggu: 1, dilayani: 1, selesai: 1 });
    // Sent as JSON: creation time as epoch ms.
    expect(d.menunggu.flatMap((l) => l.tiket)[0]!.dibuatPada).toBe(senin('09:02').getTime());
    expect(dataOperator(db, 1, 2, senin('09:10'))!.statistik.selesai).toBe(0);
  });

  it('menolak aksi atas tiket yang sedang di loket lain', () => {
    const a = ambil();
    aksi({ aksi: 'berikutnya' }, 2);
    expect(ditolak(() => aksi({ aksi: 'selesai', tiketId: a.id }, 1)).message).toMatch(
      /loket Anda/,
    );
  });

  it('transfer membuat nomor baru di layanan tujuan dan menautkan tiket lama', () => {
    db.update(s.instansi).set({ prioritasAktif: true }).run();
    ambil({ layananId: 2 }); // B001 already taken today
    const a = ambil({ prioritas: true });
    aksi({ aksi: 'berikutnya' });
    expect(ditolak(() => aksi({ aksi: 'transfer', tiketId: a.id, layananId: 1 })).status).toBe(409);
    const baru = aksi({ aksi: 'transfer', tiketId: a.id, layananId: 2 });
    expect(baru).toMatchObject({
      kodeTampil: 'B002',
      status: 'menunggu',
      prioritas: 1,
      idPengunjung: a.idPengunjung,
    });
    expect(tiket(a.id)).toMatchObject({
      status: 'selesai',
      catatan: 'Transfer ke B002',
      transferKeId: baru.id,
    });
    expect(statusTiket(db, a.kodePublik)!.transferKe).toEqual({
      kode: baru.kodePublik,
      kodeTampil: 'B002',
    });
    // Priority keeps its place: the transferred ticket is next at a counter serving B.
    expect(aksi({ aksi: 'berikutnya' }).id).toBe(baru.id);
  });

  it('panggil nomor tertentu untuk tiket ditahan, dilewati, atau menunggu hari ini', () => {
    const [a, b, c, d] = [ambil(), ambil(), ambil(), ambil({}, senin('09:00'))];
    aksi({ aksi: 'berikutnya' });
    aksi({ aksi: 'tahan', tiketId: a.id });
    aksi({ aksi: 'berikutnya' });
    aksi({ aksi: 'lewati', tiketId: b.id });
    for (const t of [a, b, c]) {
      expect(aksi({ aksi: 'panggil', tiketId: t.id }).status).toBe('dipanggil');
      aksi({ aksi: 'lewati', tiketId: t.id });
    }
    set(d.id, { tanggalAntrian: '2026-12-06' });
    expect(ditolak(() => aksi({ aksi: 'panggil', tiketId: d.id })).message).toMatch(/hari ini/);
    expect(tiket(a.id).jumlahDipanggil).toBe(2);
  });
});

describe('transisi status', () => {
  const AKSI_TIKET = [
    'panggil',
    'ulang',
    'mulai',
    'selesai',
    'lewati',
    'tahan',
    'transfer',
  ] as const;

  for (const jenis of AKSI_TIKET) {
    for (const status of s.STATUS_TIKET) {
      const boleh = (BOLEH_DARI[jenis] as readonly string[]).includes(status);
      it(`${jenis} dari ${status} ${boleh ? 'diterima' : 'ditolak'}`, () => {
        const t = ambil();
        // Tickets that are not at a counter have no loket; the rest sit at Loket 1.
        const diLoket = status !== 'menunggu' && jenis !== 'panggil';
        set(t.id, { status, loketId: diLoket ? 1 : null });
        const jalankan = () =>
          aksi(
            jenis === 'transfer'
              ? { aksi: jenis, tiketId: t.id, layananId: 2 }
              : { aksi: jenis as Exclude<JenisAksi, 'berikutnya' | 'transfer'>, tiketId: t.id },
          );
        if (boleh) {
          expect(jalankan).not.toThrow();
        } else {
          expect(ditolak(jalankan).status).toBe(409);
          expect(tiket(t.id).status).toBe(status);
          expect(db.select().from(s.tiket).all()).toHaveLength(1);
        }
      });
    }
  }
});

describe('konkurensi', () => {
  it('dua operator yang memanggil bersamaan tidak pernah mendapat tiket yang sama', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gilira-'));
    const path = join(dir, 'uji.db');
    const workers: Worker[] = [];
    try {
      ({ db, penggunaId } = siapkan(path));
      const JUMLAH = 300;
      for (let i = 0; i < JUMLAH; i++) ambil();

      const sinyal = new SharedArrayBuffer(4);
      const hasil = [1, 2].map((loketId) => {
        const w = new Worker(new URL('./panggil-worker.ts', import.meta.url), {
          workerData: { path, loketId, penggunaId, kini: senin('09:10').getTime(), sinyal },
        });
        workers.push(w);
        let siapkanOk: () => void;
        const siap = new Promise<void>((ok) => (siapkanOk = ok));
        const ids = new Promise<number[]>((ok, gagal) => {
          w.on('message', (m) => (m === 'siap' ? siapkanOk() : ok(m)));
          w.once('error', gagal);
        });
        return { siap: Promise.race([siap, ids]), ids };
      });
      await Promise.all(hasil.map((h) => h.siap));
      Atomics.store(new Int32Array(sinyal), 0, 1);
      Atomics.notify(new Int32Array(sinyal), 0);
      const [satu, dua] = await Promise.all(hasil.map((h) => h.ids));

      const semua = [...satu!, ...dua!];
      expect(new Set(semua).size).toBe(semua.length);
      expect(semua).toHaveLength(JUMLAH);
      expect(satu!.length).toBeGreaterThan(0);
      expect(dua!.length).toBeGreaterThan(0);
      expect(db.select().from(s.panggilan).all()).toHaveLength(JUMLAH);
    } finally {
      // Windows keeps the file locked while any connection is open.
      await Promise.all(workers.map((w) => w.terminate()));
      db.$client.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});

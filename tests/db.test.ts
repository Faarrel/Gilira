import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bukaDb, migrasi } from '../src/lib/db/index.ts';
import { seed } from '../src/lib/db/seed.ts';
import * as s from '../src/lib/db/skema.ts';

function dbBaru() {
  const db = bukaDb(':memory:');
  migrasi(db);
  seed(db);
  return db;
}

describe('migrasi dan seed', () => {
  it('membuat satu instansi, dua layanan, dua loket, dan tidak menggandakan', () => {
    const db = dbBaru();
    expect(seed(db)).toBe(false);
    expect(db.select().from(s.instansi).all()).toHaveLength(1);
    expect(db.select().from(s.layanan).all()).toHaveLength(2);
    expect(db.select().from(s.loket).all()).toHaveLength(2);
  });

  it('memberi instansi baru warna teal dan memindahkan yang masih biru bawaan lama', () => {
    const db = dbBaru();
    expect(db.select().from(s.instansi).get()!.warnaUtama).toBe('#0f766e');
    const waktu = { dibuatPada: new Date(), diubahPada: new Date() };
    db.insert(s.instansi)
      .values([
        { slug: 'lama', nama: 'Lama', warnaUtama: '#1d4ed8', ...waktu },
        { slug: 'pilihan', nama: 'Pilihan', warnaUtama: '#b91c1c', ...waktu },
      ])
      .run();
    db.$client.exec(readFileSync('drizzle/0002_warna-bawaan-teal.sql', 'utf8'));
    const warna = db
      .select()
      .from(s.instansi)
      .all()
      .map((i) => [i.slug, i.warnaUtama]);
    expect(warna).toEqual([
      ['contoh', '#0f766e'],
      ['lama', '#0f766e'],
      ['pilihan', '#b91c1c'],
    ]);
  });

  it('menolak nomor urut ganda, status asing, dan relasi yang tidak ada', () => {
    const db = dbBaru();
    const tiket = {
      instansiId: 1,
      layananId: 1,
      tanggalAntrian: '2026-12-07',
      nomorUrut: 1,
      kodeTampil: 'A001',
      idPengunjung: 'p1',
      kodePublik: 'k0',
    };
    const tambah = (ubah: object) => () =>
      db
        .insert(s.tiket)
        .values({ ...tiket, ...ubah })
        .run();

    tambah({ kodePublik: 'k1' })();
    expect(tambah({ kodePublik: 'k2' })).toThrow();
    expect(tambah({ kodePublik: 'k3', nomorUrut: 2, status: 'hilang' })).toThrow();
    expect(tambah({ kodePublik: 'k4', nomorUrut: 3, layananId: 99 })).toThrow();
  });
});

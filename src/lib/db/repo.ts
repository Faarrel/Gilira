import { and, eq, lt } from 'drizzle-orm';
import type { Db } from './index.ts';
import { instansi, logAudit, pengguna, sesi } from './skema.ts';

export const cariInstansi = (db: Db, slug: string) =>
  db.select().from(instansi).where(eq(instansi.slug, slug)).get();

export const tambahInstansi = (db: Db, data: typeof instansi.$inferInsert) =>
  db.insert(instansi).values(data).returning().get();

export const cariPengguna = (db: Db, instansiId: number, username: string) =>
  db
    .select()
    .from(pengguna)
    .where(and(eq(pengguna.instansiId, instansiId), eq(pengguna.username, username)))
    .get();

export const tambahPengguna = (db: Db, data: typeof pengguna.$inferInsert) =>
  db.insert(pengguna).values(data).returning().get();

export const tambahSesi = (db: Db, data: typeof sesi.$inferInsert) =>
  db.insert(sesi).values(data).run();

export const cariSesi = (db: Db, hashIdSesi: string) =>
  db
    .select({ sesi, pengguna })
    .from(sesi)
    .innerJoin(pengguna, eq(sesi.penggunaId, pengguna.id))
    .where(eq(sesi.hashIdSesi, hashIdSesi))
    .get();

export const perpanjangSesi = (db: Db, id: number, kedaluwarsaPada: Date) =>
  db.update(sesi).set({ kedaluwarsaPada }).where(eq(sesi.id, id)).run();

export const hapusSesi = (db: Db, hashIdSesi: string) =>
  db.delete(sesi).where(eq(sesi.hashIdSesi, hashIdSesi)).run();

export const hapusSesiKedaluwarsa = (db: Db, kini: Date) =>
  db.delete(sesi).where(lt(sesi.kedaluwarsaPada, kini)).run();

export const catatAudit = (db: Db, data: typeof logAudit.$inferInsert) =>
  db.insert(logAudit).values(data).run();

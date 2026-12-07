import Database, { type RunResult } from 'better-sqlite3';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as skema from './skema.ts';

export function bukaDb(path = process.env.DATABASE_PATH ?? './data/gilira.db') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const sqlite = new Database(path);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return drizzle(sqlite, { schema: skema });
}

export type Db = ReturnType<typeof bukaDb>;
/** A connection or an open transaction: repository functions accept either. */
export type Kueri = BaseSQLiteDatabase<'sync', RunResult, typeof skema>;

/**
 * Applies pending migrations (folder resolved from the working directory: run from the project
 * root). A migration that rebuilds a table (SQLite cannot alter a CHECK) drops a table others
 * point at, and the migrator runs inside a transaction, where PRAGMA foreign_keys is ignored.
 * So, as the SQLite docs prescribe for schema changes: foreign keys off around the run, then a
 * full check before switching them back on.
 */
export function migrasi(db: Db) {
  const sqlite = db.$client;
  sqlite.pragma('foreign_keys = OFF');
  try {
    migrate(db, { migrationsFolder: './drizzle' });
    const rusak = sqlite.pragma('foreign_key_check') as unknown[];
    if (rusak.length) throw new Error(`Migrasi meninggalkan ${rusak.length} rujukan yang rusak.`);
  } finally {
    sqlite.pragma('foreign_keys = ON');
  }
}

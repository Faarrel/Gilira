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

// Resolved from the working directory: run from the project root.
export const migrasi = (db: Db) => migrate(db, { migrationsFolder: './drizzle' });

// Online SQLite backup, safe while the app is running (WAL mode).
// Usage: npm run backup   (BACKUP_DIR, BACKUP_SIMPAN and DATABASE_PATH from .env)
import Database from 'better-sqlite3';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const sumber = process.env.DATABASE_PATH ?? './data/gilira.db';
const folder = process.env.BACKUP_DIR ?? './data/backup';
const simpan = Number(process.env.BACKUP_SIMPAN ?? 14);
const POLA = /^gilira-\d{8}-\d{6}\.db$/; // only files this script made are ever deleted

if (!Number.isInteger(simpan) || simpan < 1) {
  console.error('BACKUP_SIMPAN harus bilangan bulat minimal 1.');
  process.exit(1);
}

mkdirSync(folder, { recursive: true });
const cap = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const tujuan = join(folder, `gilira-${cap}.db`);

const db = new Database(sumber, { fileMustExist: true });
await db.backup(tujuan);
db.close();

// The copy inherits WAL mode; switch it back so the backup is one self-contained file.
// A backup that does not open cleanly is worse than none: check it before rotating.
const salinan = new Database(tujuan);
salinan.pragma('journal_mode = DELETE');
const hasil = salinan.pragma('integrity_check', { simple: true });
salinan.close();
if (hasil !== 'ok') {
  console.error(`Backup ${tujuan} rusak: ${String(hasil)}`);
  process.exit(1);
}

const lama = readdirSync(folder)
  .filter((f) => POLA.test(f))
  .sort()
  .slice(0, -simpan);
for (const f of lama) rmSync(join(folder, f));
console.log(`Backup dibuat: ${tujuan}. Dihapus: ${lama.length} backup lama.`);

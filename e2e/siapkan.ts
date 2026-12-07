// Fresh database for the end-to-end run. Started by playwright.config.ts before the server.
import { rmSync } from 'node:fs';
import { buatAdmin } from '../src/lib/auth/buat-admin.ts';
import { bukaDb, migrasi } from '../src/lib/db/index.ts';
import { seed } from '../src/lib/db/seed.ts';
import { jamOperasional, perangkatMonitor } from '../src/lib/db/skema.ts';
import { E2E } from './konstanta.ts';

const path = process.env.DATABASE_PATH!;
for (const akhiran of ['', '-wal', '-shm']) rmSync(path + akhiran, { force: true });

const db = bukaDb(path);
migrasi(db);
seed(db);
db.delete(jamOperasional).run(); // open around the clock, whenever the suite runs
db.update(perangkatMonitor).set({ token: E2E.tokenMonitor }).run();
await buatAdmin(db, {
  instansi: 'contoh',
  username: E2E.username,
  nama: 'Admin E2E',
  password: E2E.password,
});
db.$client.close();

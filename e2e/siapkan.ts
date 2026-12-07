// Fresh database for the end-to-end run. Started by playwright.config.ts before the server.
import { rmSync } from 'node:fs';
import { buatAdmin } from '../src/lib/auth/buat-admin.ts';
import { hashPassword } from '../src/lib/auth/password.ts';
import { bukaDb, migrasi } from '../src/lib/db/index.ts';
import { seed } from '../src/lib/db/seed.ts';
import { tambahPengguna } from '../src/lib/db/repo.ts';
import { instansi, perangkatMonitor } from '../src/lib/db/skema.ts';
import { E2E } from './konstanta.ts';

const path = process.env.DATABASE_PATH!;
for (const akhiran of ['', '-wal', '-shm']) rmSync(path + akhiran, { force: true });

const db = bukaDb(path);
migrasi(db);
seed(db);
db.update(instansi).set({ modePendaftaran: 'buka' }).run(); // manual open: works at any hour
db.update(perangkatMonitor).set({ token: E2E.tokenMonitor }).run();
await buatAdmin(db, {
  instansi: 'contoh',
  username: E2E.username,
  nama: 'Admin E2E',
  password: E2E.password,
});
tambahPengguna(db, {
  instansiId: 1,
  nama: 'Operator E2E',
  username: E2E.operator,
  hashPassword: await hashPassword(E2E.password),
  peran: 'operator',
  loketId: 1, // the admin ties each operator account to one counter
});
db.$client.close();

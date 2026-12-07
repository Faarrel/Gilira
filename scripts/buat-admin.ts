import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { ZodError } from 'zod';
import { buatAdmin } from '../src/lib/auth/buat-admin.ts';
import { bukaDb, migrasi } from '../src/lib/db/index.ts';

const { values } = parseArgs({
  options: {
    instansi: { type: 'string' },
    'nama-instansi': { type: 'string' },
    username: { type: 'string' },
    nama: { type: 'string' },
  },
});

if (!values.instansi || !values.username || !values.nama) {
  console.error(
    'Pakai: npm run buat-admin -- --instansi <slug> --username <u> --nama "<nama>" [--nama-instansi "<nama>"]',
  );
  process.exit(1);
}

// Never take the password as an argument: it would land in the shell history.
async function tanyaPassword() {
  if (process.env.GILIRA_PASSWORD) return process.env.GILIRA_PASSWORD;
  if (!process.stdin.isTTY) throw new Error('Tanpa terminal, isi GILIRA_PASSWORD.');
  const bisu = new Writable({ write: (_c, _e, selesai) => selesai() });
  const rl = createInterface({ input: process.stdin, output: bisu, terminal: true });
  process.stdout.write('Password (minimal 8 karakter, tidak ditampilkan): ');
  const password = await rl.question('');
  process.stdout.write('\nUlangi password: ');
  const ulang = await rl.question('');
  process.stdout.write('\n');
  rl.close();
  if (password !== ulang) throw new Error('Password tidak sama.');
  return password;
}

try {
  const db = bukaDb();
  migrasi(db);
  const admin = await buatAdmin(db, {
    instansi: values.instansi,
    namaInstansi: values['nama-instansi'],
    username: values.username,
    nama: values.nama,
    password: await tanyaPassword(),
  });
  console.log(`Admin "${admin.username}" dibuat.`);
} catch (e) {
  console.error(e instanceof ZodError ? e.issues.map((i) => i.message).join('\n') : String(e));
  process.exitCode = 1;
}

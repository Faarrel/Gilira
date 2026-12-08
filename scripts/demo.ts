// Demo database: the sample data plus a third layanan, staff accounts, a QR screen, a kiosk,
// a week of finished tickets for the report, and a live queue for today.
// Run: npm run db:demo -- --ganti   (replaces DATABASE_PATH, default ./data/gilira.db)
import { randomBytes } from 'node:crypto';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ambilTiket, batalTiket } from '../src/lib/antrian/ambil.ts';
import { jalankanAksi } from '../src/lib/antrian/operator.ts';
import { hashPassword } from '../src/lib/auth/password.ts';
import { bukaDb, migrasi } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import {
  instansi,
  layanan,
  loket,
  loketLayanan,
  pengaturanMonitor,
  perangkatMonitor,
} from '../src/lib/db/skema.ts';
import { waktuLokal } from '../src/lib/waktu.ts';

const path = process.env.DATABASE_PATH ?? './data/gilira.db';
if (existsSync(path)) {
  if (!process.argv.includes('--ganti')) {
    console.error(`${path} sudah ada. Tambahkan --ganti untuk menghapus dan membuat ulang.`);
    process.exit(1);
  }
  for (const akhiran of ['', '-wal', '-shm']) rmSync(path + akhiran, { force: true });
  // Uploaded logos belong to the old database.
  rmSync(join(dirname(path), 'unggahan'), { recursive: true, force: true });
}

const db = bukaDb(path);
migrasi(db);
seed(db);
const inst0 = repo.instansiUtama(db)!;
const id = inst0.id;

// Open by hand so the demo works at any hour.
db.update(instansi).set({ modePendaftaran: 'buka' }).run();
db.update(pengaturanMonitor)
  .set({
    teksBerjalan:
      'Selamat datang di Klinik Contoh. Siapkan kartu identitas dan kartu berobat Anda.',
  })
  .run();
const poli = db
  .insert(layanan)
  .values({ instansiId: id, nama: 'Poli Umum', awalan: 'C', slug: 'poli-umum', urutanTampil: 3 })
  .returning()
  .get();
const loket3 = db
  .insert(loket)
  .values({ instansiId: id, nama: 'Loket 3', nomorTampil: 3 })
  .returning()
  .get();
db.insert(loketLayanan).values({ loketId: loket3.id, layananId: poli.id }).run();

const semuaLayanan = repo.semuaLayanan(db, id);
const token = () => randomBytes(32).toString('base64url');
db.insert(perangkatMonitor)
  .values([
    {
      instansiId: id,
      nama: 'Layar pintu masuk',
      jenis: 'qr',
      token: token(),
      layananDitampilkan: semuaLayanan.map((l) => l.id),
    },
    {
      instansiId: id,
      nama: 'Kiosk lobi',
      jenis: 'kiosk',
      token: token(),
      layananDitampilkan: semuaLayanan.map((l) => l.id),
    },
  ])
  .run();

// Staff: one admin, one operator per counter. Random passwords, written to a gitignored file.
const akun: string[] = [];
const sandi = () => randomBytes(9).toString('base64url');
const admin = sandi();
repo.tambahPengguna(db, {
  instansiId: id,
  nama: 'Admin Demo',
  username: 'admin',
  hashPassword: await hashPassword(admin),
  peran: 'admin',
});
akun.push(`admin (admin): ${admin}`);
const semuaLoket = repo.semuaLoket(db, id);
const operator = new Map<number, number>();
for (const l of semuaLoket) {
  const s = sandi();
  const p = repo.tambahPengguna(db, {
    instansiId: id,
    nama: `Petugas ${l.nama}`,
    username: `operator${l.nomorTampil}`,
    hashPassword: await hashPassword(s),
    peran: 'operator',
    loketId: l.id,
  });
  operator.set(l.id, p.id);
  akun.push(`operator${l.nomorTampil} (${l.nama}): ${s}`);
}

// Deterministic randomness, so every demo database looks the same.
let benih = 42;
const acak = () => (benih = (benih * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
const antara = (a: number, b: number) => a + acak() * (b - a);
const NAMA = [
  'Budi',
  'Siti Aminah',
  'Andi Pratama',
  'Dewi Lestari',
  'Rina',
  'Agus',
  'Wulan',
  'Hendra',
  null,
  null,
];

const inst = repo.instansiUtama(db)!;
const zona = inst.zonaWaktu;
const MENIT = 60_000;
const hariIni = waktuLokal(new Date(), zona).tanggal;
// shortcut: fixed +07:00 (the seed's Asia/Jakarta); read the instansi's zone if the demo ever needs another.
const jamLokal = (tanggal: string, menit: number) =>
  new Date(Date.parse(`${tanggal}T00:00:00+07:00`) + menit * MENIT);
// Which counters serve each layanan.
const loketUntuk = new Map(
  semuaLayanan.map((l) => [
    l.id,
    semuaLoket.filter((k) =>
      db
        .select()
        .from(loketLayanan)
        .all()
        .some((r) => r.loketId === k.id && r.layananId === l.id),
    ),
  ]),
);

/** A visitor taking a number for a random layanan at `kini`. */
function ambil(kini: Date) {
  const l = semuaLayanan[Math.floor(acak() * semuaLayanan.length)]!;
  const pengunjung = randomBytes(8).toString('hex');
  const t = ambilTiket(
    db,
    inst,
    {
      layananId: l.id,
      nama: NAMA[Math.floor(acak() * NAMA.length)] ?? null,
      noHp: null,
      prioritas: false,
      idPengunjung: pengunjung,
    },
    kini,
  );
  return { t, l, kini, pengunjung };
}

/** One day: tickets arrive between `dari` and `sampai` (minutes after midnight), busiest mid-morning. */
function sehari(
  tanggal: string,
  dari: number,
  sampai: number,
  perJam: number,
  selesaiSampai: number,
) {
  const bebas = new Map(semuaLoket.map((k) => [k.id, jamLokal(tanggal, dari).getTime()]));
  const tiket = [];
  for (
    let m = dari;
    m < sampai;
    m += antara(2, 60 / perJam) * (m % 1440 > 600 && m % 1440 < 720 ? 0.6 : 1.4)
  ) {
    tiket.push(ambil(jamLokal(tanggal, m)));
  }
  for (const { t, l, kini, pengunjung } of tiket) {
    if (acak() < 0.03) {
      batalTiket(db, t.kodePublik, pengunjung, new Date(kini.getTime() + antara(2, 10) * MENIT));
      continue;
    }
    const k = loketUntuk
      .get(l.id)!
      .reduce((a, b) => (bebas.get(a.id)! <= bebas.get(b.id)! ? a : b));
    const panggil = Math.max(kini.getTime() + antara(1, 4) * MENIT, bebas.get(k.id)!);
    if (panggil > jamLokal(tanggal, selesaiSampai).getTime()) continue; // still waiting
    const pelaku = { instansiId: id, penggunaId: operator.get(k.id)! };
    jalankanAksi(db, pelaku, { aksi: 'panggil', loketId: k.id, tiketId: t.id }, new Date(panggil));
    const durasi = (acak() < 0.1 ? 1.5 : antara(3, 9)) * MENIT;
    const selesai = panggil + durasi;
    if (selesai > jamLokal(tanggal, selesaiSampai).getTime()) {
      bebas.set(k.id, Infinity); // being served right now
      continue;
    }
    const aksi = acak() < 0.08 ? 'lewati' : 'selesai';
    jalankanAksi(db, pelaku, { aksi, loketId: k.id, tiketId: t.id }, new Date(selesai));
    bebas.set(k.id, selesai);
  }
}

// The past six days (Sunday closed), then today up to now.
for (let i = 6; i >= 1; i--) {
  const tanggal = new Date(Date.parse(`${hariIni}T00:00:00Z`) - i * 86_400_000)
    .toISOString()
    .slice(0, 10);
  if (new Date(`${tanggal}T00:00:00Z`).getUTCDay() === 0) continue;
  sehari(tanggal, 8 * 60, 15 * 60, 14, 16 * 60);
}
const sekarang = (Date.now() - Date.parse(`${hariIni}T00:00:00+07:00`)) / MENIT;
const mulai = Math.max(5, sekarang - 150);
sehari(hariIni, mulai, sekarang - 1, 16, sekarang - 1);
// A queue still waiting, and every counter calling someone, so each page has something to show.
for (let i = 0; i < 10; i++) ambil(jamLokal(hariIni, sekarang - 20 + i * 2));
for (const k of semuaLoket) {
  const pelaku = { instansiId: id, penggunaId: operator.get(k.id)! };
  if (!repo.tiketDiLoket(db, k.id, hariIni))
    jalankanAksi(db, pelaku, { aksi: 'berikutnya', loketId: k.id });
}

const berkas = join(dirname(path), 'akun-demo.txt');
writeFileSync(berkas, `Akun demo Gilira (lokal). Login: /login\n${akun.join('\n')}\n`);
const ringkas = (jenis: string) =>
  repo
    .semuaPerangkatMonitor(db, id, jenis as 'qr')
    .map((p) => `/${jenis === 'panggilan' ? 'monitor' : jenis}/${p.token}`);
console.log('Database demo dibuat:', path);
console.log('Akun dan password:', berkas);
console.log('Monitor:', ...ringkas('panggilan'));
console.log('Layar QR:', ...ringkas('qr'));
console.log('Kiosk:', ...ringkas('kiosk'));
db.$client.close();

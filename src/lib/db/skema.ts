import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

export const PERAN = ['admin', 'supervisor', 'operator'] as const;
export const MODE_PENDAFTARAN = ['jadwal', 'buka', 'tutup'] as const;
export type ModePendaftaran = (typeof MODE_PENDAFTARAN)[number];
/**
 * panggilan: the TV with called numbers; qr: a screen with rotating registration QR codes;
 * kiosk: a touch screen where visitors take numbers.
 */
export const JENIS_LAYAR = ['panggilan', 'qr', 'kiosk'] as const;
export type JenisLayar = (typeof JENIS_LAYAR)[number];
export const STATUS_TIKET = [
  'menunggu',
  'dipanggil',
  'dilayani',
  'selesai',
  'dilewati',
  'ditahan',
  'dibatalkan',
] as const;
export const JENIS_PANGGILAN = ['baru', 'ulang'] as const;

const waktu = (nama: string) => integer(nama, { mode: 'timestamp_ms' });
const bool = (nama: string) => integer(nama, { mode: 'boolean' });
const oneOf = (kolom: string, nilai: readonly string[]) =>
  sql.raw(`${kolom} in (${nilai.map((n) => `'${n}'`).join(', ')})`);

const dasar = () => ({
  id: integer('id').primaryKey({ autoIncrement: true }),
  dibuatPada: waktu('dibuat_pada')
    .notNull()
    .$defaultFn(() => new Date()),
  diubahPada: waktu('diubah_pada')
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

/** Soft delete: the row stays for history and reports, but leaves every list. */
const dihapusPada = () => waktu('dihapus_pada');
const belumDihapus = sql`dihapus_pada is null`;

const instansiId = () =>
  integer('instansi_id')
    .notNull()
    .references(() => instansi.id);

export const instansi = sqliteTable('instansi', {
  ...dasar(),
  slug: text('slug').notNull().unique(),
  nama: text('nama').notNull(),
  logoUrl: text('logo_url'),
  // Unused: the theme is fixed to the design.md teal. Kept to avoid rebuilding the table.
  warnaUtama: text('warna_utama').notNull().default('#1d4ed8'),
  zonaWaktu: text('zona_waktu').notNull().default('Asia/Jakarta'),
  waktuLayananDefaultDetik: integer('waktu_layanan_default_detik').notNull().default(300),
  maksPanggilUlang: integer('maks_panggil_ulang').notNull().default(3),
  wajibNoHp: bool('wajib_no_hp').notNull().default(false),
  prioritasAktif: bool('prioritas_aktif').notNull().default(false),
  // jadwal: follow jam_operasional; buka / tutup: set by hand until changed back.
  modePendaftaran: text('mode_pendaftaran', { enum: MODE_PENDAFTARAN }).notNull().default('jadwal'),
  // Registration only within radiusMeter of (lokasiLat, lokasiLng), checked against the
  // visitor's browser location.
  batasLokasi: bool('batas_lokasi').notNull().default(false),
  lokasiLat: real('lokasi_lat'),
  lokasiLng: real('lokasi_lng'),
  radiusMeter: integer('radius_meter').notNull().default(150),
  // Numbers only after scanning a rotating QR from a QR screen (links and printed QR stop working).
  wajibQr: bool('wajib_qr').notNull().default(false),
});

export const jamOperasional = sqliteTable(
  'jam_operasional',
  {
    ...dasar(),
    instansiId: instansiId(),
    hari: integer('hari').notNull(), // 0 = Minggu, same as Date#getDay
    buka: text('buka').notNull(), // HH:MM, instansi time zone
    tutup: text('tutup').notNull(),
    libur: bool('libur').notNull().default(false),
  },
  (t) => [unique().on(t.instansiId, t.hari), check('hari_valid', sql`hari between 0 and 6`)],
);

export const pengguna = sqliteTable(
  'pengguna',
  {
    ...dasar(),
    instansiId: instansiId(),
    nama: text('nama').notNull(),
    username: text('username').notNull(), // may hold an email
    hashPassword: text('hash_password').notNull(),
    peran: text('peran', { enum: PERAN }).notNull(),
    // The one counter this account calls from; staff cannot switch counters themselves.
    loketId: integer('loket_id').references((): AnySQLiteColumn => loket.id),
    aktif: bool('aktif').notNull().default(true),
    dihapusPada: dihapusPada(),
  },
  (t) => [
    // A deleted user frees the username.
    uniqueIndex('pengguna_instansi_id_username_unique')
      .on(t.instansiId, t.username)
      .where(belumDihapus),
    check('peran_valid', oneOf('peran', PERAN)),
  ],
);

export const sesi = sqliteTable('sesi', {
  ...dasar(),
  penggunaId: integer('pengguna_id')
    .notNull()
    .references(() => pengguna.id, { onDelete: 'cascade' }),
  hashIdSesi: text('hash_id_sesi').notNull().unique(),
  kedaluwarsaPada: waktu('kedaluwarsa_pada').notNull(),
});

export const layanan = sqliteTable(
  'layanan',
  {
    ...dasar(),
    instansiId: instansiId(),
    nama: text('nama').notNull(),
    awalan: text('awalan').notNull(),
    /** Public address of its registration page: /[slug]. */
    slug: text('slug').notNull().default(''),
    kuotaHarian: integer('kuota_harian'),
    aktif: bool('aktif').notNull().default(true),
    urutanTampil: integer('urutan_tampil').notNull().default(0),
    dihapusPada: dihapusPada(),
  },
  (t) => [
    uniqueIndex('layanan_instansi_id_awalan_unique').on(t.instansiId, t.awalan).where(belumDihapus),
    uniqueIndex('layanan_instansi_id_slug_unique').on(t.instansiId, t.slug).where(belumDihapus),
    check('awalan_valid', sql`length(awalan) between 1 and 2`),
  ],
);

export const loket = sqliteTable('loket', {
  ...dasar(),
  instansiId: instansiId(),
  nama: text('nama').notNull(),
  nomorTampil: integer('nomor_tampil').notNull(),
  aktif: bool('aktif').notNull().default(true),
  dihapusPada: dihapusPada(),
});

export const loketLayanan = sqliteTable(
  'loket_layanan',
  {
    ...dasar(),
    loketId: integer('loket_id')
      .notNull()
      .references(() => loket.id, { onDelete: 'cascade' }),
    layananId: integer('layanan_id')
      .notNull()
      .references(() => layanan.id, { onDelete: 'cascade' }),
  },
  (t) => [unique().on(t.loketId, t.layananId)],
);

export const tiket = sqliteTable(
  'tiket',
  {
    ...dasar(),
    instansiId: instansiId(),
    layananId: integer('layanan_id')
      .notNull()
      .references(() => layanan.id),
    tanggalAntrian: text('tanggal_antrian').notNull(), // YYYY-MM-DD, instansi time zone
    nomorUrut: integer('nomor_urut').notNull(),
    kodeTampil: text('kode_tampil').notNull(),
    kodePublik: text('kode_publik').notNull().unique(),
    status: text('status', { enum: STATUS_TIKET }).notNull().default('menunggu'),
    prioritas: integer('prioritas').notNull().default(0),
    namaPengunjung: text('nama_pengunjung'),
    noHp: text('no_hp'),
    idPengunjung: text('id_pengunjung').notNull(),
    loketId: integer('loket_id').references(() => loket.id),
    jumlahDipanggil: integer('jumlah_dipanggil').notNull().default(0),
    dipanggilPada: waktu('dipanggil_pada'),
    mulaiDilayaniPada: waktu('mulai_dilayani_pada'),
    selesaiPada: waktu('selesai_pada'),
    catatan: text('catatan'),
    // Set on a ticket moved to another layanan: the new ticket, so the visitor can follow it.
    transferKeId: integer('transfer_ke_id').references((): AnySQLiteColumn => tiket.id),
  },
  (t) => [
    unique().on(t.layananId, t.tanggalAntrian, t.nomorUrut),
    index('tiket_antrian').on(t.instansiId, t.tanggalAntrian, t.status),
    check('status_valid', oneOf('status', STATUS_TIKET)),
    check('prioritas_valid', sql`prioritas in (0, 1)`),
  ],
);

export const panggilan = sqliteTable(
  'panggilan',
  {
    ...dasar(),
    tiketId: integer('tiket_id')
      .notNull()
      .references(() => tiket.id),
    loketId: integer('loket_id')
      .notNull()
      .references(() => loket.id),
    penggunaId: integer('pengguna_id')
      .notNull()
      .references(() => pengguna.id),
    dipanggilPada: waktu('dipanggil_pada').notNull(),
    jenis: text('jenis', { enum: JENIS_PANGGILAN }).notNull(),
  },
  () => [check('jenis_valid', oneOf('jenis', JENIS_PANGGILAN))],
);

export const perangkatMonitor = sqliteTable('perangkat_monitor', {
  ...dasar(),
  instansiId: instansiId(),
  nama: text('nama').notNull(),
  token: text('token').notNull().unique(),
  jenis: text('jenis', { enum: JENIS_LAYAR }).notNull().default('panggilan'),
  /** QR screens and kiosks: the layanan they offer (1 to MAKS_QR_LAYAR). Unused by call monitors. */
  layananDitampilkan: text('layanan_ditampilkan', { mode: 'json' })
    .$type<number[]>()
    .notNull()
    .default([]),
  /** At most MAKS_LOKET_MONITOR; empty = the first active lokets. */
  loketDitampilkan: text('loket_ditampilkan', { mode: 'json' })
    .$type<number[]>()
    .notNull()
    .default([]),
  aktif: bool('aktif').notNull().default(true),
});

export const pengaturanMonitor = sqliteTable('pengaturan_monitor', {
  ...dasar(),
  instansiId: instansiId().unique(),
  teksBerjalan: text('teks_berjalan').notNull().default(''),
  // Unused since the monitor dropped its call history. Kept to avoid a table rebuild.
  tampilkanRiwayat: integer('tampilkan_riwayat').notNull().default(5),
  tema: text('tema').notNull().default('gelap'),
  mediaSamping: text('media_samping', { mode: 'json' })
    .$type<{ jenis: 'gambar' | 'video'; url: string }[]>()
    .notNull()
    .default([]),
});

export const logAudit = sqliteTable('log_audit', {
  ...dasar(),
  instansiId: instansiId(),
  penggunaId: integer('pengguna_id').references(() => pengguna.id),
  aksi: text('aksi').notNull(),
  detail: text('detail', { mode: 'json' }).$type<Record<string, unknown>>(),
});

export type Peran = (typeof PERAN)[number];
export type StatusTiket = (typeof STATUS_TIKET)[number];
/** Statuses that hold a place in the queue: one per visitor per layanan per day. */
export const STATUS_AKTIF = ['menunggu', 'dipanggil', 'dilayani', 'ditahan'] as const;
export type Instansi = typeof instansi.$inferSelect;
export type Tiket = typeof tiket.$inferSelect;

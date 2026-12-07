import { beforeAll, describe, expect, it } from 'vitest';
import { bacaFilter, csvLaporan, formatDurasi, hitungLaporan } from '../src/lib/antrian/laporan.ts';
import { bukaDb, migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import type { StatusTiket } from '../src/lib/db/skema.ts';

/** WIB wall-clock time on a given day. */
const wib = (tanggal: string, jam: string) => new Date(`${tanggal}T${jam}+07:00`);
const H1 = '2026-12-07';
const H2 = '2026-12-08';

let db: Db;
let operator: number;
let n = 0;

function tiket(a: {
  tanggal?: string;
  layananId: 1 | 2;
  kode: string;
  status: StatusTiket;
  dibuat: string;
  panggil?: string[]; // first is the new call, the rest recalls
  mulai?: string;
  selesai?: string;
  loketId?: 1 | 2;
  transferKeId?: number;
}) {
  const tanggal = a.tanggal ?? H1;
  const t = repo.tambahTiket(db, {
    instansiId: 1,
    layananId: a.layananId,
    tanggalAntrian: tanggal,
    nomorUrut: ++n,
    kodeTampil: a.kode,
    kodePublik: `kode${n}`.padEnd(10, 'x'),
    status: a.status,
    idPengunjung: `p${n}`,
    namaPengunjung: 'Siti',
    noHp: '081234567890',
    loketId: a.loketId ?? null,
    jumlahDipanggil: a.panggil?.length ?? 0,
    dibuatPada: wib(tanggal, a.dibuat),
    dipanggilPada: a.panggil ? wib(tanggal, a.panggil.at(-1)!) : null,
    mulaiDilayaniPada: a.mulai ? wib(tanggal, a.mulai) : null,
    selesaiPada: a.selesai ? wib(tanggal, a.selesai) : null,
    transferKeId: a.transferKeId ?? null,
  });
  a.panggil?.forEach((jam, i) =>
    repo.tambahPanggilan(db, {
      tiketId: t.id,
      loketId: a.loketId!,
      penggunaId: operator,
      dipanggilPada: wib(tanggal, jam),
      jenis: i ? 'ulang' : 'baru',
    }),
  );
  return t;
}

/*
 * Hand-checked data for 2026-12-07 (WIB). Layanan 1 = Pendaftaran, 2 = Farmasi.
 *   A001 L1  taken 08:00, called 08:10 (recalled 08:12), served 08:12-08:20  selesai   wait 600, service 480
 *   A002 L1  taken 08:05, called 08:25                                          dilewati  wait 1200
 *   B001 L2  taken 09:30, called 09:40, served 09:41-09:51                     selesai   wait 600, service 600
 *   A003     taken 09:45                                                        dibatalkan
 *   B002     taken 09:50                                                        menunggu
 *   A005     taken 23:30 (16:30 UTC)                                            menunggu
 * Plus A004 on 2026-12-08 08:00, finished at L1 08:30-08:35 after being called 08:30.
 */
beforeAll(() => {
  db = bukaDb(':memory:');
  migrasi(db);
  seed(db);
  operator = repo.tambahPengguna(db, {
    instansiId: 1,
    nama: 'Op',
    username: 'op',
    hashPassword: 'x',
    peran: 'operator',
  }).id;
  tiket({
    layananId: 1,
    kode: 'A001',
    status: 'selesai',
    dibuat: '08:00:00',
    panggil: ['08:10:00', '08:12:00'],
    mulai: '08:12:00',
    selesai: '08:20:00',
    loketId: 1,
  });
  tiket({
    layananId: 1,
    kode: 'A002',
    status: 'dilewati',
    dibuat: '08:05:00',
    panggil: ['08:25:00'],
    loketId: 1,
  });
  tiket({
    layananId: 2,
    kode: 'B001',
    status: 'selesai',
    dibuat: '09:30:00',
    panggil: ['09:40:00'],
    mulai: '09:41:00',
    selesai: '09:51:00',
    loketId: 2,
  });
  tiket({ layananId: 1, kode: 'A003', status: 'dibatalkan', dibuat: '09:45:00' });
  tiket({ layananId: 2, kode: 'B002', status: 'menunggu', dibuat: '09:50:00' });
  tiket({ layananId: 1, kode: 'A005', status: 'menunggu', dibuat: '23:30:00' });
  tiket({
    tanggal: H2,
    layananId: 1,
    kode: 'A004',
    status: 'selesai',
    dibuat: '08:00:00',
    panggil: ['08:30:00'],
    mulai: '08:30:00',
    selesai: '08:35:00',
    loketId: 1,
  });
});

const data = (dari: string, sampai: string, layananId: number | null = null) =>
  hitungLaporan(repo.tiketLaporan(db, 1, dari, sampai, layananId), 'Asia/Jakarta');

describe('angka laporan sama dengan hitungan manual', () => {
  it('satu hari, semua layanan', () => {
    const l = data(H1, H1);
    expect(l.total).toBe(6);
    expect(l.perStatus).toEqual({
      menunggu: 2,
      dipanggil: 0,
      dilayani: 0,
      selesai: 2,
      dilewati: 1,
      ditahan: 0,
      dibatalkan: 1,
    });
    expect(l.rataTungguDetik).toBe((600 + 1200 + 600) / 3); // 800: from the first call, not the recall
    expect(l.rataLayananDetik).toBe((480 + 600) / 2);
    expect(l.tidakHadir).toBeCloseTo(1 / 3);
    expect(l.perJam[8]).toBe(2);
    expect(l.perJam[9]).toBe(3);
    expect(l.perJam[23]).toBe(1); // WIB hour, not the server's or UTC's 16
    expect(l.perJam.reduce((a, b) => a + b)).toBe(6);
    expect(l.jamTersibuk).toBe(9);
    expect(l.perLoket).toEqual([
      { nama: 'Loket 1', selesai: 1, dilewati: 1, rataLayananDetik: 480 },
      { nama: 'Loket 2', selesai: 1, dilewati: 0, rataLayananDetik: 600 },
    ]);
  });

  it('filter layanan', () => {
    const l = data(H1, H1, 2);
    expect(l.total).toBe(2);
    expect(l.rataTungguDetik).toBe(600);
    expect(l.rataLayananDetik).toBe(600);
    expect(l.tidakHadir).toBe(0);
    expect(l.perLoket).toEqual([
      { nama: 'Loket 2', selesai: 1, dilewati: 0, rataLayananDetik: 600 },
    ]);
  });

  it('rentang dua hari', () => {
    const l = data(H1, H2);
    expect(l.total).toBe(7);
    expect(l.rataTungguDetik).toBe((600 + 1200 + 600 + 1800) / 4); // A004 waited 08:00-08:30
    expect(l.rataLayananDetik).toBe((480 + 600 + 300) / 3);
    expect(l.tidakHadir).toBe(1 / 4);
    expect(l.perLoket[0]).toEqual({
      nama: 'Loket 1',
      selesai: 2,
      dilewati: 1,
      rataLayananDetik: 390,
    });
  });

  it('rentang tanpa tiket tidak membagi dengan nol', () => {
    const l = data('2026-01-01', '2026-01-02');
    expect(l).toMatchObject({
      total: 0,
      rataTungguDetik: null,
      rataLayananDetik: null,
      tidakHadir: null,
      jamTersibuk: null,
      perLoket: [],
    });
  });

  it('tiket yang dipindah dihitung terpisah', () => {
    const asal = tiket({
      tanggal: '2026-12-09',
      layananId: 1,
      kode: 'A001',
      status: 'selesai',
      dibuat: '10:00:00',
    });
    const baru = tiket({
      tanggal: '2026-12-09',
      layananId: 2,
      kode: 'B001',
      status: 'menunggu',
      dibuat: '10:05:00',
    });
    repo.gantiStatus(db, asal.id, ['selesai'], 'selesai', { transferKeId: baru.id });
    const l = data('2026-12-09', '2026-12-09');
    expect(l.dipindah).toBe(1);
    expect(l.perStatus.selesai).toBe(1);
  });
});

describe('CSV', () => {
  it('satu baris per tiket, jam lokal, tanpa data pribadi', () => {
    const csv = csvLaporan(repo.tiketLaporan(db, 1, H1, H1, null), 'Asia/Jakarta');
    expect(csv.startsWith('﻿')).toBe(true);
    const baris = csv.slice(1).trimEnd().split('\r\n');
    expect(baris).toHaveLength(7);
    expect(baris[0]).toBe(
      'tanggal,kode,layanan,status,prioritas,loket,diambil,dipanggil_pertama,mulai_dilayani,selesai,tunggu_detik,layanan_detik,jumlah_dipanggil,dipindah',
    );
    expect(baris[1]).toBe(
      '2026-12-07,A001,Pendaftaran,selesai,0,Loket 1,08:00:00,08:10:00,08:12:00,08:20:00,600,480,2,0',
    );
    expect(baris[4]).toBe('2026-12-07,A003,Pendaftaran,dibatalkan,0,,09:45:00,,,,,,0,0');
    expect(csv).not.toContain('Siti');
    expect(csv).not.toContain('0812');
  });

  it('mengutip koma dan tanda kutip, dan menjinakkan rumus', () => {
    repo.ubahLayanan(db, 1, 2, { nama: '=HYPERLINK("x"), Farmasi' });
    const csv = csvLaporan(repo.tiketLaporan(db, 1, H1, H1, 2), 'Asia/Jakarta');
    expect(csv).toContain(`"'=HYPERLINK(""x""), Farmasi"`);
    repo.ubahLayanan(db, 1, 2, { nama: 'Farmasi' });
  });
});

describe('filter', () => {
  const p = (q: string) => bacaFilter(new URLSearchParams(q), H1);
  it('bawaan hari ini, dan tanggal terbalik ditukar', () => {
    expect(p('')).toEqual({ dari: H1, sampai: H1, layananId: null, galat: null });
    expect(p('dari=2026-12-08&sampai=2026-12-01&layanan=2')).toEqual({
      dari: '2026-12-01',
      sampai: '2026-12-08',
      layananId: 2,
      galat: null,
    });
    expect(p('dari=2026-12-01')).toMatchObject({ dari: '2026-12-01', sampai: '2026-12-01' });
  });
  it('menolak format salah dan rentang lebih dari setahun', () => {
    expect(p('dari=kemarin').galat).toBeTruthy();
    expect(p('dari=2025-01-01&sampai=2026-12-07').galat).toMatch(/366 hari/);
    expect(p('dari=2025-12-07&sampai=2026-12-06').galat).toBeNull();
  });
});

it('format durasi', () => {
  expect(formatDurasi(null)).toBe('–');
  expect(formatDurasi(45)).toBe('45 dtk');
  expect(formatDurasi(800)).toBe('13 mnt 20 dtk');
});

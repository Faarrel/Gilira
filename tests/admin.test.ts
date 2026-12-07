import { beforeEach, describe, expect, it } from 'vitest';
import { jalankanAdmin, pesanSalah, skemaAdmin } from '../src/lib/admin/aksi.ts';
import { sedangBuka } from '../src/lib/antrian/ambil.ts';
import { Ditolak } from '../src/lib/antrian/galat.ts';
import { keadaanLayarQr } from '../src/lib/antrian/layar-qr.ts';
import { kioskSah } from '../src/lib/antrian/kiosk.ts';
import { keadaanMonitor } from '../src/lib/antrian/monitor.ts';
import { cocokPassword } from '../src/lib/auth/password.ts';
import { buatSesi, periksaSesi } from '../src/lib/auth/sesi.ts';
import { bukaDb, migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import { waktuLokal } from '../src/lib/waktu.ts';

let db: Db;
let admin: { instansiId: number; penggunaId: number };

beforeEach(() => {
  db = bukaDb(':memory:');
  migrasi(db);
  seed(db); // layanan A = 1, B = 2; Loket 1 and 2
  const p = repo.tambahPengguna(db, {
    instansiId: 1,
    nama: 'Admin',
    username: 'admin',
    hashPassword: 'x',
    peran: 'admin',
  });
  admin = { instansiId: 1, penggunaId: p.id };
});

/** Parses like the API does (form strings in), then runs. */
const jalankan = (masukan: Record<string, unknown>) =>
  jalankanAdmin(db, admin, skemaAdmin.parse(masukan));

const ditolak = async (p: Promise<unknown>, pesan: string) => {
  const e = await p.catch((x: unknown) => x);
  expect(e).toBeInstanceOf(Ditolak);
  expect((e as Ditolak).message).toBe(pesan);
};

const jamBiasa = Array.from({ length: 7 }, () => ({ buka: '08:00', tutup: '16:00' }));
const instansiDasar = {
  aksi: 'instansi.simpan',
  nama: 'Klinik Baru',
  zonaWaktu: 'Asia/Makassar',
  jam: jamBiasa,
};

describe('skema form', () => {
  it('mengubah isian form menjadi tipe yang benar', () => {
    const a = skemaAdmin.parse({
      aksi: 'layanan.simpan',
      id: '',
      nama: ' Kasir ',
      awalan: 'ks',
      kuotaHarian: '',
      urutanTampil: '3',
      aktif: 'on',
    });
    expect(a).toEqual({
      aksi: 'layanan.simpan',
      nama: 'Kasir',
      awalan: 'KS',
      urutanTampil: 3,
      aktif: true,
    });
    // An unticked box is simply absent from the form.
    const b = skemaAdmin.parse({ aksi: 'loket.simpan', nama: 'L3', nomorTampil: '3' });
    expect(b).toMatchObject({ aktif: false, layananIds: [] });
  });

  it('memberi pesan yang bisa dibaca admin', () => {
    const awalan = skemaAdmin.safeParse({ aksi: 'layanan.simpan', nama: 'X', awalan: 'ABC' });
    expect(pesanSalah(awalan.error!)).toBe('Awalan harus 1 atau 2 huruf.');
    const loket = skemaAdmin.safeParse({ aksi: 'loket.simpan', nama: '', nomorTampil: '1' });
    expect(pesanSalah(loket.error!)).toBe('Data yang dikirim tidak valid. (nama)');
  });

  it('menolak jam buka setelah jam tutup dan zona waktu asing', () => {
    const jam = jamBiasa.map((j, i) => (i === 2 ? { buka: '17:00', tutup: '09:00' } : j));
    const salah = (ubah: object) =>
      pesanSalah(skemaAdmin.safeParse({ ...instansiDasar, ...ubah }).error!);
    expect(salah({ jam })).toBe('Jam buka harus lebih awal dari jam tutup.');
    expect(salah({ zonaWaktu: 'Mars/Olympus' })).toBe('Zona waktu tidak dikenal.');
    // A day off may keep any hours.
    jam[2] = { ...jam[2]!, libur: 'on' } as never;
    expect(skemaAdmin.safeParse({ ...instansiDasar, jam }).success).toBe(true);
  });
});

describe('layanan dan loket', () => {
  it('menambah dan mengubah layanan, menolak awalan ganda', async () => {
    const { id } = await jalankan({
      aksi: 'layanan.simpan',
      nama: 'Kasir',
      awalan: 'c',
      aktif: 'on',
    });
    expect(repo.cariLayanan(db, 1, id)).toMatchObject({
      awalan: 'C',
      aktif: true,
      kuotaHarian: null,
    });

    await ditolak(
      jalankan({ aksi: 'layanan.simpan', nama: 'Lain', awalan: 'A' }),
      'Awalan itu sudah dipakai layanan lain.',
    );
    // Saving a layanan with its own prefix is fine; unticked "aktif" deactivates it.
    await jalankan({
      aksi: 'layanan.simpan',
      id: 1,
      nama: 'Daftar',
      awalan: 'A',
      kuotaHarian: '50',
    });
    expect(repo.cariLayanan(db, 1, 1)).toMatchObject({
      nama: 'Daftar',
      aktif: false,
      kuotaHarian: 50,
    });
    expect(repo.daftarLayananAktif(db, 1).map((l) => l.id)).not.toContain(1);
  });

  it('alamat layanan: dari nama, tetap saat diganti nama, unik, dan tidak memakai kata halaman lain', async () => {
    const { id } = await jalankan({
      aksi: 'layanan.simpan',
      nama: 'Poli Gigi & Mulut',
      awalan: 'G',
    });
    expect(repo.cariLayanan(db, 1, id)!.slug).toBe('poli-gigi-mulut');
    await jalankan({ aksi: 'layanan.simpan', id, nama: 'Poli Gigi', awalan: 'G' });
    expect(repo.cariLayanan(db, 1, id)!.slug).toBe('poli-gigi-mulut');
    await jalankan({ aksi: 'layanan.simpan', id, nama: 'Poli Gigi', awalan: 'G', slug: 'gigi' });
    expect(repo.cariLayananSlug(db, 1, 'gigi')!.id).toBe(id);
    await ditolak(
      jalankan({ aksi: 'layanan.simpan', nama: 'Gigi', awalan: 'H', slug: 'gigi' }),
      'Alamat itu sudah dipakai layanan lain.',
    );
    const salah = (slug: string) =>
      pesanSalah(
        skemaAdmin.safeParse({ aksi: 'layanan.simpan', nama: 'X', awalan: 'X', slug }).error!,
      );
    expect(salah('admin')).toBe('Alamat itu dipakai halaman lain. Pilih alamat lain.');
    expect(salah('ada/spasi')).toBe('Alamat hanya boleh huruf kecil, angka, dan tanda hubung (-).');
    // A name that is itself a page word gets the prefix in front.
    const login = await jalankan({ aksi: 'layanan.simpan', nama: 'Login', awalan: 'M' });
    expect(repo.cariLayanan(db, 1, login.id)!.slug).toBe('m-login');
  });

  it('mengatur layanan yang dilayani loket', async () => {
    await jalankan({
      aksi: 'loket.simpan',
      id: 2,
      nama: 'Loket 2',
      nomorTampil: '2',
      aktif: 'on',
      layananIds: ['2'],
    });
    expect(repo.layananLoket(db, 2).map((l) => l.id)).toEqual([2]);
    const { id } = await jalankan({
      aksi: 'loket.simpan',
      nama: 'Loket 10',
      nomorTampil: '10',
      aktif: 'on',
      layananIds: ['1', '2'],
    });
    expect(repo.layananLoket(db, id).map((l) => l.id)).toEqual([1, 2]);
  });

  it('tidak bisa memakai layanan atau loket instansi lain', async () => {
    const lain = repo.tambahInstansi(db, { slug: 'lain', nama: 'Lain' });
    const { id } = repo.tambahLayanan(db, { instansiId: lain.id, nama: 'X', awalan: 'X' });
    await ditolak(
      jalankan({
        aksi: 'loket.simpan',
        id: 1,
        nama: 'L',
        nomorTampil: '1',
        layananIds: [String(id)],
      }),
      'Data tidak ditemukan.',
    );
    await ditolak(
      jalankan({ aksi: 'layanan.simpan', id: String(id), nama: 'Y', awalan: 'Y' }),
      'Data tidak ditemukan.',
    );
  });
});

describe('hapus', () => {
  /** A ticket in play today, which must block deleting its layanan or loket. */
  const tiketHariIni = (data: { status?: 'menunggu' | 'dipanggil'; loketId?: number } = {}) =>
    repo.tambahTiket(db, {
      instansiId: 1,
      layananId: 1,
      tanggalAntrian: waktuLokal(new Date(), 'Asia/Jakarta').tanggal,
      nomorUrut: 1,
      kodeTampil: 'A001',
      kodePublik: 'kodeuji123',
      idPengunjung: 'p1',
      dibuatPada: new Date(),
      diubahPada: new Date(),
      ...data,
    });
  const pesanTiket =
    'Masih ada tiket aktif hari ini. Selesaikan atau lewati dulu, atau nonaktifkan saja.';

  it('menyembunyikan layanan, membebaskan awalannya, dan menyimpan riwayat tiket', async () => {
    const t = tiketHariIni();
    await ditolak(jalankan({ aksi: 'layanan.hapus', id: 1 }), pesanTiket);

    db.$client.prepare("update tiket set status = 'selesai' where id = ?").run(t.id);
    await jalankan({ aksi: 'layanan.hapus', id: 1 });
    expect(repo.semuaLayanan(db, 1).map((l) => l.id)).toEqual([2]);
    expect(repo.daftarLayananAktif(db, 1).map((l) => l.id)).toEqual([2]);
    expect(repo.cariTiket(db, 1, t.id)?.layananId).toBe(1); // history kept for reports

    await jalankan({ aksi: 'layanan.simpan', nama: 'Baru', awalan: 'A', aktif: 'on' });
    await ditolak(jalankan({ aksi: 'layanan.hapus', id: 1 }), 'Data tidak ditemukan.');
    await ditolak(
      jalankan({ aksi: 'layanan.simpan', id: 1, nama: 'Hidup lagi', awalan: 'Z' }),
      'Data tidak ditemukan.',
    );
  });

  it('menolak hapus loket yang sedang memanggil tiket', async () => {
    tiketHariIni({ status: 'dipanggil', loketId: 1 });
    await ditolak(jalankan({ aksi: 'loket.hapus', id: 1 }), pesanTiket);
    await jalankan({ aksi: 'loket.hapus', id: 2 });
    expect(repo.semuaLoket(db, 1).map((k) => k.id)).toEqual([1]);
    expect(repo.daftarLoketAktif(db, 1).map((k) => k.id)).toEqual([1]);
  });

  it('menghapus pengguna: sesi putus, username bisa dipakai lagi, diri sendiri ditolak', async () => {
    const { id } = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Dodi',
      username: 'dodi',
      peran: 'operator',
      password: 'rahasia-dodi',
    });
    const { token } = buatSesi(db, id);
    await jalankan({ aksi: 'pengguna.hapus', id });
    expect(periksaSesi(db, token)).toBeNull();
    expect(repo.cariPengguna(db, 1, 'dodi')).toBeUndefined();
    expect(repo.semuaPengguna(db, 1).map((p) => p.id)).not.toContain(id);

    const baru = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Dodi Baru',
      username: 'dodi',
      peran: 'operator',
      password: 'rahasia-dodi',
    });
    expect(repo.cariPengguna(db, 1, 'dodi')?.id).toBe(baru.id);

    await ditolak(
      jalankan({ aksi: 'pengguna.hapus', id: admin.penggunaId }),
      'Anda tidak bisa menghapus akun sendiri.',
    );
  });
});

describe('pengguna', () => {
  it('menambah pengguna dengan password ter-hash dan menolak username ganda', async () => {
    const { id } = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Ani',
      username: 'Ani',
      peran: 'operator',
      password: 'rahasia-ani',
    });
    const ani = repo.cariPengguna(db, 1, 'ani')!;
    expect(ani.id).toBe(id);
    expect(await cocokPassword(ani.hashPassword, 'rahasia-ani')).toBe(true);
    await ditolak(
      jalankan({
        aksi: 'pengguna.tambah',
        nama: 'A',
        username: 'ani',
        peran: 'operator',
        password: 'xxxxxxxx',
      }),
      'Username itu sudah dipakai.',
    );
  });

  it('ganti password mengeluarkan semua sesi pengguna itu', async () => {
    const { id } = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Budi',
      username: 'budi',
      peran: 'operator',
      password: 'lama-lama-1',
    });
    const { token } = buatSesi(db, id);
    await jalankan({ aksi: 'pengguna.reset', id, password: 'baru-baru-2' });
    expect(periksaSesi(db, token)).toBeNull();
    expect(await cocokPassword(repo.cariPengguna(db, 1, 'budi')!.hashPassword, 'baru-baru-2')).toBe(
      true,
    );
  });

  it('nonaktif langsung memutus sesi, dan admin tidak bisa mengunci diri sendiri', async () => {
    const { id } = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Cici',
      username: 'cici',
      peran: 'operator',
      password: 'rahasia-cici',
    });
    const { token } = buatSesi(db, id);
    await jalankan({ aksi: 'pengguna.ubah', id, nama: 'Cici', peran: 'operator' });
    expect(periksaSesi(db, token)).toBeNull();

    const diri = { aksi: 'pengguna.ubah', id: admin.penggunaId, nama: 'Admin' };
    const pesan = 'Anda tidak bisa menonaktifkan akun sendiri atau melepas peran admin Anda.';
    await ditolak(jalankan({ ...diri, peran: 'admin' }), pesan);
    await ditolak(jalankan({ ...diri, peran: 'operator', aktif: 'on' }), pesan);
    await jalankan({ ...diri, nama: 'Admin Utama', peran: 'admin', aktif: 'on' });
  });

  it('hanya mengenal peran admin dan operator', () => {
    const r = skemaAdmin.safeParse({
      aksi: 'pengguna.tambah',
      nama: 'Sup',
      username: 'sup',
      peran: 'supervisor',
      password: 'rahasia-sup',
    });
    expect(r.success).toBe(false);
  });

  it('menautkan akun ke satu loket milik instansi ini', async () => {
    const { id } = await jalankan({
      aksi: 'pengguna.tambah',
      nama: 'Dodi',
      username: 'dodi',
      peran: 'operator',
      loketId: '1',
      password: 'rahasia-dodi',
    });
    expect(repo.semuaPengguna(db, 1).find((p) => p.id === id)?.loketId).toBe(1);
    await jalankan({ aksi: 'pengguna.ubah', id, nama: 'Dodi', peran: 'operator', loketId: '' });
    expect(repo.semuaPengguna(db, 1).find((p) => p.id === id)?.loketId).toBeNull();
    const ubah = { aksi: 'pengguna.ubah', id, nama: 'Dodi', peran: 'operator', loketId: 999 };
    await ditolak(jalankan(ubah), 'Data tidak ditemukan.');
  });

  it('batas lokasi butuh titik, radius minimal 50 m', async () => {
    const atur = (data: object) => skemaAdmin.safeParse({ aksi: 'lokasi.simpan', ...data });
    expect(pesanSalah(atur({ batasLokasi: 'on', radiusMeter: '150' }).error!)).toBe(
      'Tandai titik lokasi di peta sebelum menyalakan batas lokasi.',
    );
    expect(atur({ lat: '-6.2', lng: '106.8', radiusMeter: '10' }).success).toBe(false);
    await jalankan({
      aksi: 'lokasi.simpan',
      batasLokasi: 'on',
      lat: '-6.2',
      lng: '106.8',
      radiusMeter: '200',
    });
    expect(repo.cariInstansiId(db, 1)).toMatchObject({
      batasLokasi: true,
      lokasiLat: -6.2,
      lokasiLng: 106.8,
      radiusMeter: 200,
    });
    await jalankan({ aksi: 'lokasi.simpan', lat: '', lng: '', radiusMeter: '200' });
    expect(repo.cariInstansiId(db, 1)?.batasLokasi).toBe(false);
  });

  it('password pendek ditolak', () => {
    const r = skemaAdmin.safeParse({ aksi: 'pengguna.reset', id: 1, password: 'pendek' });
    expect(pesanSalah(r.error!)).toBe('Password minimal 8 karakter.');
  });
});

describe('monitor', () => {
  it('membuat token acak 256 bit dan mencabutnya', async () => {
    const { id } = await jalankan({ aksi: 'monitor.simpan', nama: 'TV 2', loketIds: ['2'] });
    const tv = repo.semuaPerangkatMonitor(db, 1).find((p) => p.id === id)!;
    expect(tv.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tv.loketDitampilkan).toEqual([2]);
    expect(keadaanMonitor(db, tv.token)).not.toBeNull();

    await jalankan({ aksi: 'monitor.cabut', id });
    expect(keadaanMonitor(db, tv.token)).toBeNull();
  });

  it('teks berjalan langsung terbaca oleh keadaan monitor', async () => {
    await jalankan({ aksi: 'tampilan.simpan', teksBerjalan: 'Halo' });
    const token = repo.semuaPerangkatMonitor(db, 1)[0]!.token;
    expect(keadaanMonitor(db, token)).toMatchObject({ teksBerjalan: 'Halo' });
  });

  it('kartu loket: loket pilihan yang aktif, paling banyak 4', async () => {
    for (const n of [3, 4, 5]) {
      await jalankan({
        aksi: 'loket.simpan',
        nama: `Loket ${n}`,
        nomorTampil: String(n),
        aktif: 'on',
      });
    }
    const { id: nonaktif } = await jalankan({
      aksi: 'loket.simpan',
      nama: 'Loket 6',
      nomorTampil: '6',
    });
    const { id } = await jalankan({
      aksi: 'monitor.simpan',
      nama: 'TV B',
      loketIds: ['2', String(nonaktif)],
    });
    const tv = repo.semuaPerangkatMonitor(db, 1).find((p) => p.id === id)!;
    expect(keadaanMonitor(db, tv.token)!.loket.map((k) => k.nama)).toEqual(['Loket 2']);
    // No choice: the first 4 active lokets.
    const semua = repo.semuaPerangkatMonitor(db, 1)[0]!.token;
    expect(keadaanMonitor(db, semua)!.loket.map((k) => k.nama)).toEqual([
      'Loket 1',
      'Loket 2',
      'Loket 3',
      'Loket 4',
    ]);
    const r = skemaAdmin.safeParse({
      aksi: 'monitor.simpan',
      nama: 'TV C',
      loketIds: ['1', '2', '3', '4', '5'],
    });
    expect(pesanSalah(r.error!)).toBe('Satu monitor paling banyak menampilkan 4 loket.');
  });
});

describe('layar QR', () => {
  it('membuat layar 1–4 layanan dengan QR berganti, terpisah dari monitor panggilan', async () => {
    const { id } = await jalankan({
      aksi: 'layarQr.simpan',
      nama: 'Pintu',
      layananIds: ['2', '1'],
    });
    const layar = repo.semuaPerangkatMonitor(db, 1, 'qr').find((p) => p.id === id)!;
    expect(repo.semuaPerangkatMonitor(db, 1).some((p) => p.id === id)).toBe(false);
    expect(keadaanMonitor(db, layar.token)).toBeNull();

    repo.ubahInstansi(db, 1, { modePendaftaran: 'buka' });
    const k = keadaanLayarQr(db, layar.token, 'https://antre.test')!;
    expect(k.layanan.map((l) => l.id)).toEqual([2, 1]);
    expect(k.layanan[0]!.svg).toContain('<svg');
    expect(k.sisaMs).toBeGreaterThan(0);

    await jalankan({ aksi: 'layarQr.simpan', id: String(id), nama: 'Pintu', layananIds: ['1'] });
    expect(keadaanLayarQr(db, layar.token, '')!.layanan.map((l) => l.id)).toEqual([1]);

    // Closed: no QR to scan.
    repo.ubahInstansi(db, 1, { modePendaftaran: 'tutup' });
    expect(keadaanLayarQr(db, layar.token, '')!.layanan[0]!.svg).toBeNull();

    await jalankan({ aksi: 'monitor.cabut', id });
    expect(keadaanLayarQr(db, layar.token, '')).toBeNull();
  });

  it('menolak 0 atau lebih dari 4 layanan, dan layanan instansi lain', async () => {
    for (const layananIds of [[], ['1', '2', '1', '2', '1']]) {
      const r = skemaAdmin.safeParse({ aksi: 'layarQr.simpan', nama: 'X', layananIds });
      expect(pesanSalah(r.error!)).toBe('Pilih 1 sampai 4 layanan.');
    }
    await ditolak(
      jalankan({ aksi: 'layarQr.simpan', nama: 'X', layananIds: ['99'] }),
      'Data tidak ditemukan.',
    );
  });

  it('kiosk dibuat admin dengan token acak, terpisah dari layar lain', async () => {
    const { id } = await jalankan({ aksi: 'kiosk.simpan', nama: 'Lobi', layananIds: ['1', '2'] });
    const kiosk = repo.semuaPerangkatMonitor(db, 1, 'kiosk').find((p) => p.id === id)!;
    expect(kiosk.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(kioskSah(db, kiosk.token, 2)?.id).toBe(id);
    expect(keadaanLayarQr(db, kiosk.token, '')).toBeNull();
    expect(keadaanMonitor(db, kiosk.token)).toBeNull();
    await jalankan({ aksi: 'monitor.cabut', id });
    expect(kioskSah(db, kiosk.token)).toBeNull();
  });

  it('toggle wajib QR tersimpan di instansi', async () => {
    await jalankan({ aksi: 'qr.atur', wajibQr: 'on' });
    expect(repo.cariInstansiId(db, 1)!.wajibQr).toBe(true);
    await jalankan({ aksi: 'qr.atur' });
    expect(repo.cariInstansiId(db, 1)!.wajibQr).toBe(false);
  });
});

describe('pengaturan instansi', () => {
  it('menyimpan pengaturan dan jam operasional yang langsung dipakai', async () => {
    const jam = jamBiasa.map((j, i) => (i === 1 ? { buka: '07:00', tutup: '09:00' } : j));
    await jalankan({ ...instansiDasar, jam });
    const inst = repo.cariInstansi(db, 'contoh')!;
    expect(inst).toMatchObject({ nama: 'Klinik Baru', zonaWaktu: 'Asia/Makassar' });
    // Monday 08:30 in Makassar (UTC+8) is inside 07:00-09:00; 09:30 is not.
    expect(sedangBuka(db, inst, new Date('2026-12-07T08:30:00+08:00'))).toBe(true);
    expect(sedangBuka(db, inst, new Date('2026-12-07T09:30:00+08:00'))).toBe(false);
  });

  it('membuka dan menutup pendaftaran secara manual', async () => {
    const malam = new Date('2026-12-07T22:00:00+07:00');
    await jalankan({ aksi: 'pendaftaran.atur', mode: 'buka' });
    expect(sedangBuka(db, repo.cariInstansi(db, 'contoh')!, malam)).toBe(true);
    await jalankan({ aksi: 'pendaftaran.atur', mode: 'jadwal' });
    expect(sedangBuka(db, repo.cariInstansi(db, 'contoh')!, malam)).toBe(false);
    expect(() => skemaAdmin.parse({ aksi: 'pendaftaran.atur', mode: 'selalu' })).toThrow();
  });
});

it('setiap perubahan tercatat di log audit tanpa password', async () => {
  await jalankan({
    aksi: 'pengguna.tambah',
    nama: 'Dodi',
    username: 'dodi',
    peran: 'operator',
    password: 'rahasia-dodi',
  });
  const [log] = repo.logAuditTerbaru(db, 1, 1);
  expect(log).toMatchObject({ aksi: 'pengguna.tambah', pengguna: 'Admin' });
  expect(log!.detail).toMatchObject({ username: 'dodi', peran: 'operator' });
  expect(JSON.stringify(log!.detail)).not.toContain('rahasia');
});

it('isi form admin menjadi JSON bertingkat', async () => {
  const { isiForm } = await import('../src/lib/form-admin.ts');
  const fd = new FormData();
  fd.append('nama', 'Kasir');
  fd.append('layananIds[]', '1');
  fd.append('layananIds[]', '3');
  fd.append('jam.0.buka', '08:00');
  fd.append('jam.0.libur', 'on');
  fd.append('jam.1.buka', '09:00');
  expect(isiForm('loket.simpan', fd)).toEqual({
    aksi: 'loket.simpan',
    nama: 'Kasir',
    layananIds: ['1', '3'],
    jam: [{ buka: '08:00', libur: 'on' }, { buka: '09:00' }],
  });
});

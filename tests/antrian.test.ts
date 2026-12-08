import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { ambilTiket, batalTiket, skemaAmbil, type AmbilMasukan } from '../src/lib/antrian/ambil.ts';
import { formatEstimasi, kodeTampil } from '../src/lib/antrian/format.ts';
import { Ditolak } from '../src/lib/antrian/galat.ts';
import { infoLayanan, statusTiket } from '../src/lib/antrian/info.ts';
import { jarakMeter } from '../src/lib/antrian/lokasi.ts';
import { bukaDb, migrasi, type Db } from '../src/lib/db/index.ts';
import * as repo from '../src/lib/db/repo.ts';
import { seed } from '../src/lib/db/seed.ts';
import * as s from '../src/lib/db/skema.ts';
import { teks } from '../src/lib/teks.ts';
import { waktuLokal } from '../src/lib/waktu.ts';

let db: Db;
let inst: s.Instansi;
let nomorPengunjung = 0;

beforeEach(() => {
  db = bukaDb(':memory:');
  migrasi(db);
  seed(db); // Klinik Contoh, Asia/Jakarta, Mon-Sat 08:00-16:00, A = layanan 1, B = 2
  inst = repo.cariInstansi(db, 'contoh')!;
});

/** 2026-12-07 is a Monday. */
const senin = (jam: string) => new Date(`2026-12-07T${jam}:00+07:00`);

const ambil = (m: Partial<AmbilMasukan> = {}, kini = senin('09:00'), i = inst) =>
  ambilTiket(
    db,
    i,
    {
      layananId: 1,
      nama: null,
      noHp: null,
      prioritas: false,
      idPengunjung: `p${++nomorPengunjung}`,
      ...m,
    },
    kini,
  );

function ditolak(f: () => unknown) {
  try {
    f();
  } catch (e) {
    if (e instanceof Ditolak) return e;
    throw e;
  }
  throw new Error('tidak ditolak');
}

const ubahInstansi = (data: Partial<s.Instansi>) => {
  db.update(s.instansi).set(data).where(eq(s.instansi.id, inst.id)).run();
  inst = repo.cariInstansi(db, 'contoh')!;
};
const ubahTiket = (id: number, data: Partial<s.Tiket>) =>
  db.update(s.tiket).set(data).where(eq(s.tiket.id, id)).run();

describe('waktu dan format', () => {
  it('memakai zona waktu instansi di sekitar tengah malam', () => {
    expect(waktuLokal(new Date('2026-12-07T16:59:59Z'), 'Asia/Jakarta')).toEqual({
      tanggal: '2026-12-07',
      hari: 1,
      jam: '23:59',
    });
    expect(waktuLokal(new Date('2026-12-07T17:00:00Z'), 'Asia/Jakarta')).toEqual({
      tanggal: '2026-12-08',
      hari: 2,
      jam: '00:00',
    });
    expect(waktuLokal(new Date('2026-12-07T17:00:00Z'), 'UTC').tanggal).toBe('2026-12-07');
  });

  it('memformat kode dan estimasi', () => {
    expect([1, 12, 999, 1000].map((n) => kodeTampil('A', n))).toEqual([
      'A001',
      'A012',
      'A999',
      'A1000',
    ]);
    expect([0, 30, 420, 620, 13 * 60, 75 * 60, 120 * 60].map(formatEstimasi)).toEqual([
      'sebentar lagi',
      'sekitar 1 menit',
      'sekitar 7 menit',
      'sekitar 10 menit',
      'sekitar 15 menit',
      'sekitar 1 jam 15 menit',
      'sekitar 2 jam',
    ]);
  });
});

describe('penomoran harian', () => {
  it('menaikkan nomor per layanan', () => {
    expect([ambil(), ambil(), ambil({ layananId: 2 }), ambil()].map((t) => t.kodeTampil)).toEqual([
      'A001',
      'A002',
      'B001',
      'A003',
    ]);
  });

  it('mulai dari 1 lagi saat tanggal instansi berganti, bukan tanggal UTC', () => {
    db.delete(s.jamOperasional).run(); // no hour limit, so midnight is allowed
    const sebelum = ambil({}, new Date('2026-12-07T16:59:00Z')); // 23:59 WIB
    const sesudah = ambil({}, new Date('2026-12-07T17:01:00Z')); // 00:01 WIB next day
    expect([sebelum.tanggalAntrian, sebelum.kodeTampil]).toEqual(['2026-12-07', 'A001']);
    expect([sesudah.tanggalAntrian, sesudah.kodeTampil]).toEqual(['2026-12-08', 'A001']);

    ubahInstansi({ zonaWaktu: 'UTC' }); // same instant is still 7 December in UTC
    expect(ambil({}, new Date('2026-12-07T17:02:00Z')).kodeTampil).toBe('A002');
  });

  it('menyimpan kode publik acak 10 karakter yang berbeda', () => {
    const [a, b] = [ambil(), ambil()];
    expect(a.kodePublik).toMatch(/^[a-z2-9]{10}$/);
    expect(a.kodePublik).not.toBe(b.kodePublik);
  });
});

describe('aturan pengambilan', () => {
  it('menolak di luar jam operasional dan pada hari libur', () => {
    expect(ditolak(() => ambil({}, senin('07:59'))).message).toMatch(/jam operasional/);
    expect(ditolak(() => ambil({}, senin('16:00'))).message).toMatch(/jam operasional/);
    expect(ditolak(() => ambil({}, new Date('2026-12-06T10:00:00+07:00'))).status).toBe(409);
    expect(ambil({}, senin('08:00')).kodeTampil).toBe('A001');
  });

  it('mengikuti buka/tutup manual dari admin, mengalahkan jam dan hari libur', () => {
    ubahInstansi({ modePendaftaran: 'buka' });
    expect(ambil({}, senin('22:00')).kodeTampil).toBe('A001');
    expect(ambil({}, new Date('2026-12-06T10:00:00+07:00')).kodeTampil).toBe('A001'); // Sunday
    ubahInstansi({ modePendaftaran: 'tutup' });
    expect(ditolak(() => ambil({}, senin('09:00'))).message).toBe(teks.ambil.ditutup);
  });

  it('menolak layanan nonaktif atau yang tidak ada', () => {
    db.update(s.layanan).set({ aktif: false }).where(eq(s.layanan.id, 2)).run();
    expect(ditolak(() => ambil({ layananId: 2 })).status).toBe(404);
    expect(ditolak(() => ambil({ layananId: 99 })).status).toBe(404);
  });

  it('menolak saat kuota habis; tiket batal tidak dihitung', () => {
    db.update(s.layanan).set({ kuotaHarian: 2 }).where(eq(s.layanan.id, 1)).run();
    const pertama = ambil({ idPengunjung: 'x' });
    ambil();
    expect(ditolak(() => ambil()).message).toMatch(/Kuota/);
    batalTiket(db, pertama.kodePublik, 'x');
    expect(ambil().kodeTampil).toBe('A003');
    expect(ambil({ layananId: 2 }).kodeTampil).toBe('B001');
  });

  it('wajib nomor HP bila diatur, dan prioritas hanya bila diaktifkan', () => {
    expect(ambil({ prioritas: true }).prioritas).toBe(0);
    ubahInstansi({ wajibNoHp: true, prioritasAktif: true });
    expect(ditolak(() => ambil()).status).toBe(400);
    expect(ambil({ noHp: '081234567890', prioritas: true }).prioritas).toBe(1);
  });
});

describe('satu tiket aktif per pengunjung per layanan', () => {
  it('menolak tiket kedua dari cookie yang sama dan menunjuk tiketnya', () => {
    const t = ambil({ idPengunjung: 'saya' });
    const e = ditolak(() => ambil({ idPengunjung: 'saya' }));
    expect([e.status, e.kodeTiket]).toEqual([409, t.kodePublik]);
    expect(ambil({ idPengunjung: 'saya', layananId: 2 }).kodeTampil).toBe('B001');
  });

  it('menolak nomor HP yang sama dalam bentuk lain tanpa membocorkan tiketnya', () => {
    const hp = (v: string) => skemaAmbil.parse({ instansi: 'contoh', layananId: 1, noHp: v }).noHp;
    expect(hp('6281234567890')).toBe('081234567890');
    expect(hp('')).toBeNull();

    ambil({ noHp: hp('081234567890') });
    const e = ditolak(() => ambil({ noHp: hp('6281234567890') }));
    expect([e.status, e.kodeTiket]).toEqual([409, undefined]);
  });

  it('nomor HP hanya angka, diawali 08, 10 sampai 13 digit', () => {
    const sah = (v: string) =>
      skemaAmbil.safeParse({ instansi: 'contoh', layananId: 1, noHp: v }).success;
    for (const v of ['0812345678', '0812345678901', '6281234567890']) expect(sah(v)).toBe(true);
    for (const v of [
      '+6281234567890', // plus sign
      '0812 3456 7890', // spaces
      '0812-3456-7890',
      '12ab',
      '081234567', // 9 digits
      '08123456789012', // 14 digits
      '0212345678', // landline, not 08
      '0812345678٣', // non-ASCII digit
    ]) {
      expect(sah(v), v).toBe(false);
    }
  });

  it('nama hanya huruf dan tanda baca nama, 2 sampai 50 karakter, spasi dirapikan', () => {
    const nama = (v: string) => skemaAmbil.safeParse({ instansi: 'contoh', layananId: 1, nama: v });
    expect(nama("  Siti   Nur'aini ").data?.nama).toBe("Siti Nur'aini");
    for (const v of ['M. Rizki', 'Anne-Marie', 'Ni Made Ayu', 'Zoë', 'Budi']) {
      expect(nama(v).success, v).toBe(true);
    }
    expect(nama('').data?.nama).toBeNull();
    for (const v of [
      'B', // too short
      'a'.repeat(51),
      'Budi123',
      '<script>alert(1)</script>',
      'Budi 😀',
      '=HYPERLINK("x")', // spreadsheet formula when exported
      'Budi ',
      'Budi​', // zero-width space
      '-Budi', // must start with a letter
    ]) {
      expect(nama(v).success, v).toBe(false);
    }
  });

  it('boleh lagi setelah tiket selesai, dan tiket kemarin tidak menghalangi', () => {
    const t = ambil({ idPengunjung: 'saya' });
    ubahTiket(t.id, { status: 'ditahan' });
    expect(ditolak(() => ambil({ idPengunjung: 'saya' })).status).toBe(409);
    ubahTiket(t.id, { status: 'selesai' });
    ambil({ idPengunjung: 'saya' });
    const besok = new Date('2026-12-08T09:00:00+07:00');
    expect(ambil({ idPengunjung: 'saya' }, besok).kodeTampil).toBe('A001');
  });
});

describe('pembatalan', () => {
  it('hanya oleh pemilik dan hanya selama menunggu', () => {
    const t = ambil({ idPengunjung: 'saya' });
    expect(ditolak(() => batalTiket(db, t.kodePublik, 'orang-lain')).status).toBe(404);
    expect(batalTiket(db, t.kodePublik, 'saya').status).toBe('dibatalkan');
    expect(ditolak(() => batalTiket(db, t.kodePublik, 'saya')).message).toMatch(/menunggu/);
  });
});

describe('status tiket dan estimasi', () => {
  it('mendahulukan prioritas, lalu yang lebih awal', () => {
    ubahInstansi({ prioritasAktif: true });
    const [a, b, c] = [ambil(), ambil(), ambil({ prioritas: true })];
    const diDepan = (k: string) => statusTiket(db, k)!.diDepan;
    expect([diDepan(a.kodePublik), diDepan(b.kodePublik), diDepan(c.kodePublik)]).toEqual([
      1, 2, 0,
    ]);
  });

  it('memakai waktu default bila data kurang dari 5, lalu rata-rata data', () => {
    const [, , c] = [ambil(), ambil(), ambil()];
    // 300 s default x 2 ahead / 2 active counters
    expect(statusTiket(db, c.kodePublik)!.estimasiDetik).toBe(300);

    for (let i = 0; i < 5; i++) {
      const t = ambil({}, senin('08:30'));
      ubahTiket(t.id, {
        status: 'selesai',
        mulaiDilayaniPada: senin('08:30'),
        selesaiPada: senin('08:31'),
      });
    }
    expect(statusTiket(db, c.kodePublik)!.estimasiDetik).toBe(60);

    db.update(s.loket).set({ aktif: false }).where(eq(s.loket.id, 2)).run();
    expect(statusTiket(db, c.kodePublik)!.estimasiDetik).toBe(120);
    expect(infoLayanan(db, inst, 1, undefined, senin('09:00'))).toMatchObject({
      menunggu: 3,
      estimasiDetik: 180,
    });
  });

  it('menampilkan nomor yang dipanggil dan loket tujuan, tanpa data pribadi', () => {
    const [a, b] = [ambil({ nama: 'Budi', noHp: '081234567890' }), ambil()];
    ubahTiket(a.id, { status: 'dipanggil', loketId: 2, dipanggilPada: senin('09:05') });
    const sa = statusTiket(db, a.kodePublik, a.idPengunjung)!;
    expect(sa).toMatchObject({ loket: 'Loket 2', sedangDipanggil: 'A001', milikSaya: true });
    expect(JSON.stringify(sa)).not.toMatch(/Budi|0812/);
    expect(statusTiket(db, b.kodePublik)).toMatchObject({ diDepan: 0, loket: null });
    expect(statusTiket(db, 'tidak-ada')).toBeNull();
  });

  it('halaman layanan: tiket milik pengunjung, sisa kuota, dan layanan tutup', () => {
    db.update(s.layanan).set({ kuotaHarian: 3 }).where(eq(s.layanan.id, 1)).run();
    const a = ambil({ idPengunjung: 'saya' });
    ubahTiket(ambil().id, { status: 'dipanggil', dipanggilPada: senin('09:01') });
    const info = infoLayanan(db, inst, 1, 'saya', senin('09:05'))!;
    expect(info).toMatchObject({
      awalan: 'A',
      menunggu: 1,
      sedangDipanggil: 'A002',
      sisaKuota: 1,
      tiketSaya: { kode: a.kodePublik, kodeTampil: 'A001' },
    });
    expect(infoLayanan(db, inst, 1, 'orang-lain', senin('09:05'))!.tiketSaya).toBeNull();
    db.update(s.layanan).set({ aktif: false }).where(eq(s.layanan.id, 2)).run();
    expect(infoLayanan(db, inst, 2, undefined, senin('09:05'))).toBeNull();
    expect(infoLayanan(db, inst, 99, undefined)).toBeNull();
  });
});

describe('batas lokasi', () => {
  // Monas, Jakarta; 0.001 degree of latitude is about 111 m.
  const pusat = { lat: -6.1754, lng: 106.8272 };
  const geser = (meterUtara: number) => ({ ...pusat, lat: pusat.lat + meterUtara / 111_195 });

  it('menghitung jarak dalam meter', () => {
    expect(jarakMeter(pusat, pusat)).toBe(0);
    expect(jarakMeter(pusat, geser(100))).toBeCloseTo(100, 0);
    // Jakarta to Bandung, roughly 120 km in a straight line.
    expect(jarakMeter(pusat, { lat: -6.9175, lng: 107.6191 }) / 1000).toBeCloseTo(120, -1);
  });

  it('hanya menerima pengunjung di dalam radius saat dinyalakan', () => {
    ubahInstansi({ lokasiLat: pusat.lat, lokasiLng: pusat.lng, radiusMeter: 150 });
    expect(ambil().nomorUrut).toBe(1); // off: no location needed

    ubahInstansi({ batasLokasi: true });
    expect(ditolak(() => ambil()).message).toBe(teks.ambil.perluLokasi);
    expect(ditolak(() => ambil({ lokasi: geser(200) })).message).toBe(teks.ambil.diluarRadius(150));
    expect(ambil({ lokasi: geser(140) }).nomorUrut).toBe(2);
    expect(ambil({ bebasLokasi: true }).nomorUrut).toBe(3); // a listed kiosk
  });
});

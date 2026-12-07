import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Ditolak } from '../antrian/galat.ts';
import { hashPassword } from '../auth/password.ts';
import { skemaUsername } from '../auth/validasi.ts';
import type { Db, Kueri } from '../db/index.ts';
import { buatSlug, SLUG_SAH, SLUG_TERPAKAI } from '../antrian/format.ts';
import { MAKS_QR_LAYAR } from '../antrian/layar-qr.ts';
import { MAKS_LOKET_MONITOR } from '../antrian/monitor.ts';
import * as repo from '../db/repo.ts';
import { MODE_PENDAFTARAN, PERAN } from '../db/skema.ts';
import { teks } from '../teks.ts';
import { waktuLokal } from '../waktu.ts';

const t = teks.admin.galat;
// Phone GPS indoors is often off by tens of metres: a smaller circle would turn away people
// standing at the counter.
const MIN_RADIUS = 50;

// Admin forms post strings: an empty field means "not set", an unticked box is absent.
const kosong = (v: unknown) => (v === '' || v === null ? undefined : v);
const centang = z.preprocess((v) => v === true || v === 'on', z.boolean());
const id = z.coerce.number().int().positive();
const idBaru = z.preprocess(kosong, id.optional());
const daftarId = z.array(id).max(200).default([]);
const nama = z.string().trim().min(1).max(100);
const bulat = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, t.jam);
const password = z.string().min(8, t.password).max(200);
const zonaSah = (zona: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
};

export const skemaAdmin = z.discriminatedUnion('aksi', [
  z.object({
    aksi: z.literal('layanan.simpan'),
    id: idBaru,
    nama,
    awalan: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{1,2}$/, t.awalan),
    // Empty: made from the name.
    slug: z.preprocess(
      kosong,
      z
        .string()
        .trim()
        .toLowerCase()
        .max(50)
        .regex(SLUG_SAH, t.slug)
        .refine((s) => !SLUG_TERPAKAI.includes(s), t.slugTerpakai)
        .optional(),
    ),
    kuotaHarian: z.preprocess(kosong, bulat(1, 100_000).optional()),
    urutanTampil: z.preprocess(kosong, bulat(0, 999).default(0)),
    aktif: centang,
  }),
  z.object({
    aksi: z.literal('loket.simpan'),
    id: idBaru,
    nama,
    nomorTampil: bulat(1, 999),
    aktif: centang,
    layananIds: daftarId,
  }),
  z.object({
    aksi: z.literal('pengguna.tambah'),
    nama,
    username: skemaUsername,
    peran: z.enum(PERAN),
    loketId: idBaru,
    password,
  }),
  z.object({
    aksi: z.literal('pengguna.ubah'),
    id,
    nama,
    peran: z.enum(PERAN),
    loketId: idBaru,
    aktif: centang,
  }),
  z.object({ aksi: z.literal('pengguna.reset'), id, password }),
  z.object({
    aksi: z.literal('monitor.simpan'),
    id: idBaru,
    nama,
    loketIds: z.array(id).max(MAKS_LOKET_MONITOR, t.maksLoket).default([]),
  }),
  z.object({ aksi: z.literal('monitor.cabut'), id }),
  ...(['layarQr.simpan', 'kiosk.simpan'] as const).map((aksi) =>
    z.object({
      aksi: z.literal(aksi),
      id: idBaru,
      nama,
      layananIds: z.array(id).min(1, t.layananQr).max(MAKS_QR_LAYAR, t.layananQr),
    }),
  ),
  z.object({ aksi: z.literal('qr.atur'), wajibQr: centang }),
  z.object({ aksi: z.literal('layanan.hapus'), id }),
  z.object({ aksi: z.literal('loket.hapus'), id }),
  z.object({ aksi: z.literal('pengguna.hapus'), id }),
  z.object({
    aksi: z.literal('instansi.simpan'),
    nama,
    zonaWaktu: z.string().refine(zonaSah, t.zona),
    jam: z
      .array(z.object({ buka: jam, tutup: jam, libur: centang }))
      .length(7)
      .refine((h) => h.every((j) => j.libur || j.buka < j.tutup), t.bukaTutup),
  }),
  z.object({ aksi: z.literal('pendaftaran.atur'), mode: z.enum(MODE_PENDAFTARAN) }),
  z
    .object({
      aksi: z.literal('lokasi.simpan'),
      batasLokasi: centang,
      lat: z.preprocess(kosong, z.coerce.number().min(-90).max(90).optional()),
      lng: z.preprocess(kosong, z.coerce.number().min(-180).max(180).optional()),
      radiusMeter: bulat(MIN_RADIUS, 5000),
    })
    .refine((a) => !a.batasLokasi || (a.lat !== undefined && a.lng !== undefined), t.titikLokasi),
  z.object({
    aksi: z.literal('tampilan.simpan'),
    teksBerjalan: z.string().trim().max(500),
  }),
]);
export type AksiAdmin = z.output<typeof skemaAdmin>;

const PESAN_KAMI = new Set<string>(Object.values(t));

/** The first problem, worded for the admin: our own message, else the field's name. */
export function pesanSalah(galat: z.ZodError) {
  const isu = galat.issues[0];
  if (isu && PESAN_KAMI.has(isu.message)) return isu.message;
  return isu?.path.length ? `${teks.galat.masukan} (${isu.path.join('.')})` : teks.galat.masukan;
}

interface Pelaku {
  instansiId: number;
  penggunaId: number;
}

/** 256 bits, URL-safe. */
export const tokenMonitorBaru = () => randomBytes(32).toString('base64url');

/**
 * Runs one admin change in a transaction and writes it to the audit log (without passwords).
 * Returns the message to show and the id of the row created or changed.
 */
export async function jalankanAdmin(db: Db, pelaku: Pelaku, a: AksiAdmin) {
  // Hash before the transaction: better-sqlite3 transactions must stay synchronous.
  const hash = 'password' in a ? await hashPassword(a.password) : undefined;
  return db.transaction(
    (tx) => {
      const hasil = ubah(tx, pelaku, a, hash);
      const detail: Record<string, unknown> = { ...a, id: hasil.id };
      delete detail.password;
      delete detail.aksi;
      repo.catatAudit(tx, { ...pelaku, aksi: a.aksi, detail });
      return hasil;
    },
    { behavior: 'immediate' },
  );
}

const ada = <T>(baris: T | undefined) => {
  if (!baris) throw new Ditolak(t.tidakAda, 404);
  return baris;
};

function layananMilik(q: Kueri, instansiId: number, ids: number[]) {
  const milik = new Set(repo.semuaLayanan(q, instansiId).map((l) => l.id));
  if (!ids.every((i) => milik.has(i))) throw new Ditolak(t.tidakAda, 404);
  return [...new Set(ids)];
}

function loketMilik(q: Kueri, instansiId: number, ids: number[]) {
  const milik = new Set(repo.semuaLoket(q, instansiId).map((k) => k.id));
  if (!ids.every((i) => milik.has(i))) throw new Ditolak(t.tidakAda, 404);
  return [...new Set(ids)];
}

const loketPengguna = (q: Kueri, instansiId: number, id?: number) =>
  id ? loketMilik(q, instansiId, [id])[0]! : null;

function ubah(q: Kueri, { instansiId, penggunaId }: Pelaku, a: AksiAdmin, hash?: string) {
  const p = teks.admin.tersimpan;
  // Soft delete keeps tickets and reports intact; the row only leaves the lists.
  const hapus = { aktif: false, dihapusPada: new Date() };
  const hariIni = () =>
    waktuLokal(new Date(), repo.cariInstansiId(q, instansiId)!.zonaWaktu).tanggal;
  switch (a.aksi) {
    case 'layanan.hapus': {
      if (repo.hitungTiketAktif(q, { layananId: a.id }, hariIni())) {
        throw new Ditolak(t.masihAdaTiket);
      }
      const { id } = ada(repo.ubahLayanan(q, instansiId, a.id, hapus));
      return { pesan: teks.admin.dihapus, id };
    }
    case 'loket.hapus': {
      if (repo.hitungTiketAktif(q, { loketId: a.id }, hariIni())) {
        throw new Ditolak(t.masihAdaTiket);
      }
      const { id } = ada(repo.ubahLoket(q, instansiId, a.id, hapus));
      return { pesan: teks.admin.dihapus, id };
    }
    case 'pengguna.hapus': {
      if (a.id === penggunaId) throw new Ditolak(t.hapusDiriSendiri);
      const { id } = ada(repo.ubahPengguna(q, instansiId, a.id, hapus));
      repo.hapusSesiPengguna(q, id);
      return { pesan: teks.admin.dihapus, id };
    }
    case 'layanan.simpan': {
      const lain = repo.cariAwalan(q, instansiId, a.awalan);
      if (lain && lain.id !== a.id) throw new Ditolak(t.awalanDipakai);
      // No address given: a renamed layanan keeps its old one (printed QR codes point there);
      // a new one gets it from its name.
      const lama = a.id ? repo.cariLayanan(q, instansiId, a.id)?.slug : undefined;
      let slug = a.slug ?? (lama || buatSlug(a.nama));
      if (!slug || SLUG_TERPAKAI.includes(slug))
        slug = `${a.awalan.toLowerCase()}-${slug}`.replace(/-$/, '');
      const pemilik = repo.cariLayananSlug(q, instansiId, slug);
      if (pemilik && pemilik.id !== a.id) throw new Ditolak(t.slugDipakai);
      const data = {
        nama: a.nama,
        awalan: a.awalan,
        slug,
        kuotaHarian: a.kuotaHarian ?? null,
        urutanTampil: a.urutanTampil,
        aktif: a.aktif,
      };
      const { id } = a.id
        ? ada(repo.ubahLayanan(q, instansiId, a.id, data))
        : repo.tambahLayanan(q, { ...data, instansiId });
      return { pesan: p, id };
    }
    case 'loket.simpan': {
      const layananIds = layananMilik(q, instansiId, a.layananIds);
      const data = { nama: a.nama, nomorTampil: a.nomorTampil, aktif: a.aktif };
      const { id } = a.id
        ? ada(repo.ubahLoket(q, instansiId, a.id, data))
        : repo.tambahLoket(q, { ...data, instansiId });
      repo.aturLayananLoket(q, id, layananIds);
      return { pesan: p, id };
    }
    case 'pengguna.tambah': {
      if (repo.cariPengguna(q, instansiId, a.username)) throw new Ditolak(t.usernameDipakai);
      const { id } = repo.tambahPengguna(q, {
        instansiId,
        nama: a.nama,
        username: a.username,
        peran: a.peran,
        loketId: loketPengguna(q, instansiId, a.loketId),
        hashPassword: hash!,
      });
      return { pesan: p, id };
    }
    case 'pengguna.ubah': {
      // An admin cannot lock themself out.
      if (a.id === penggunaId && (a.peran !== 'admin' || !a.aktif)) {
        throw new Ditolak(t.diriSendiri);
      }
      const { id } = ada(
        repo.ubahPengguna(q, instansiId, a.id, {
          nama: a.nama,
          peran: a.peran,
          loketId: loketPengguna(q, instansiId, a.loketId),
          aktif: a.aktif,
        }),
      );
      return { pesan: p, id };
    }
    case 'pengguna.reset': {
      const { id } = ada(repo.ubahPengguna(q, instansiId, a.id, { hashPassword: hash! }));
      repo.hapusSesiPengguna(q, id); // every device must log in with the new password
      return { pesan: teks.admin.pengguna.direset, id };
    }
    case 'monitor.simpan': {
      const data = { nama: a.nama, loketDitampilkan: loketMilik(q, instansiId, a.loketIds) };
      const { id } = a.id
        ? ada(repo.ubahPerangkatMonitor(q, instansiId, a.id, data))
        : repo.tambahPerangkatMonitor(q, { ...data, instansiId, token: tokenMonitorBaru() });
      return { pesan: p, id };
    }
    case 'monitor.cabut': {
      const { id } = ada(repo.ubahPerangkatMonitor(q, instansiId, a.id, { aktif: false }));
      return { pesan: teks.admin.perangkat.dicabut, id };
    }
    case 'layarQr.simpan':
    case 'kiosk.simpan': {
      const data = { nama: a.nama, layananDitampilkan: layananMilik(q, instansiId, a.layananIds) };
      const { id } = a.id
        ? ada(repo.ubahPerangkatMonitor(q, instansiId, a.id, data))
        : repo.tambahPerangkatMonitor(q, {
            ...data,
            instansiId,
            jenis: a.aksi === 'kiosk.simpan' ? 'kiosk' : 'qr',
            token: tokenMonitorBaru(),
          });
      return { pesan: p, id };
    }
    case 'qr.atur': {
      repo.ubahInstansi(q, instansiId, { wajibQr: a.wajibQr });
      return { pesan: p, id: instansiId };
    }
    case 'instansi.simpan': {
      repo.ubahInstansi(q, instansiId, {
        nama: a.nama,
        zonaWaktu: a.zonaWaktu,
      });
      repo.gantiJam(
        q,
        instansiId,
        a.jam.map((j, hari) => ({ ...j, hari })),
      );
      return { pesan: p, id: instansiId };
    }
    case 'lokasi.simpan': {
      repo.ubahInstansi(q, instansiId, {
        batasLokasi: a.batasLokasi,
        lokasiLat: a.lat ?? null,
        lokasiLng: a.lng ?? null,
        radiusMeter: a.radiusMeter,
      });
      return { pesan: p, id: instansiId };
    }
    case 'pendaftaran.atur': {
      repo.ubahInstansi(q, instansiId, { modePendaftaran: a.mode });
      return { pesan: p, id: instansiId };
    }
    case 'tampilan.simpan': {
      repo.simpanPengaturanMonitor(q, instansiId, {
        teksBerjalan: a.teksBerjalan,
      });
      return { pesan: p, id: instansiId };
    }
  }
}

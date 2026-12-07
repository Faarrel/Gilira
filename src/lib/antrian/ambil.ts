import { randomInt } from 'node:crypto';
import { z } from 'zod';
import type { Db, Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import type { Instansi } from '../db/skema.ts';
import { teks } from '../teks.ts';
import { waktuLokal } from '../waktu.ts';
import { kodeTampil } from './format.ts';
import { Ditolak } from './galat.ts';
import { jarakMeter } from './lokasi.ts';

const t = teks.ambil;

/** Strips separators and turns +62 / 62 into a leading 0, so one phone has one form. */
const skemaHp = z
  .string()
  .transform((v) => v.replace(/[\s().-]/g, ''))
  .refine((v) => v === '' || /^\+?\d{8,15}$/.test(v), t.hpTidakValid)
  .transform((v) => v.replace(/^\+?62/, '0') || null);

export const skemaAmbil = z.object({
  instansi: z.string().min(1).max(100),
  layananId: z.coerce.number().int().positive(),
  nama: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v || null),
  noHp: skemaHp.optional().transform((v) => v ?? null),
  prioritas: z.boolean().optional().default(false),
  // The visitor's browser location; used for the check only, never stored.
  lokasi: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .optional(),
});

export type AmbilMasukan = Omit<z.output<typeof skemaAmbil>, 'instansi'> & {
  idPengunjung: string;
  /** A listed kiosk is on site by definition (and may have no location sensor). */
  bebasLokasi?: boolean;
};

/**
 * Rejects a visitor outside the instansi's radius when the location limit is on.
 * shortcut: trusts the location the browser sends, which a determined user can fake; it
 * stops casual remote sign-ups, not fraud.
 */
function periksaLokasi(inst: Instansi, m: AmbilMasukan) {
  if (!inst.batasLokasi || m.bebasLokasi || inst.lokasiLat === null || inst.lokasiLng === null) {
    return;
  }
  if (!m.lokasi) throw new Ditolak(t.perluLokasi, 403);
  const jarak = jarakMeter(m.lokasi, { lat: inst.lokasiLat, lng: inst.lokasiLng });
  if (jarak > inst.radiusMeter) throw new Ditolak(t.diluarRadius(inst.radiusMeter), 403);
}

const ALFABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no 0/o, 1/i/l
export const kodePublikBaru = () =>
  Array.from({ length: 10 }, () => ALFABET[randomInt(ALFABET.length)]).join('');

/**
 * Whether numbers can be taken now. A manual open or close wins over the opening hours;
 * otherwise open unless today's row says closed (a day with no row has no hour limit).
 */
export function sedangBuka(q: Kueri, inst: Instansi, kini: Date) {
  if (inst.modePendaftaran !== 'jadwal') return inst.modePendaftaran === 'buka';
  const { hari, jam } = waktuLokal(kini, inst.zonaWaktu);
  const j = repo.cariJamHari(q, inst.id, hari);
  return !j || (!j.libur && jam >= j.buka && jam < j.tutup);
}

export function ambilTiket(db: Db, inst: Instansi, m: AmbilMasukan, kini = new Date()) {
  if (inst.wajibNoHp && !m.noHp) throw new Ditolak(t.wajibHp, 400);
  periksaLokasi(inst, m);

  // IMMEDIATE takes the write lock first, so two requests cannot read the same max number.
  return db.transaction(
    (tx) => {
      const l = repo.cariLayanan(tx, inst.id, m.layananId);
      if (!l?.aktif) throw new Ditolak(t.layananTidakAda, 404);
      if (!sedangBuka(tx, inst, kini)) {
        throw new Ditolak(inst.modePendaftaran === 'tutup' ? t.ditutup : t.tutup);
      }

      const { tanggal } = waktuLokal(kini, inst.zonaWaktu);
      const aktif = repo.cariTiketAktif(tx, {
        layananId: l.id,
        tanggal,
        idPengunjung: m.idPengunjung,
        noHp: m.noHp,
      });
      if (aktif) {
        // Only point to the ticket if it is this browser's: a phone match may be someone else.
        const milikSendiri = aktif.idPengunjung === m.idPengunjung;
        throw new Ditolak(t.sudahPunya, 409, milikSendiri ? aktif.kodePublik : undefined);
      }
      if (l.kuotaHarian !== null && repo.hitungTerbit(tx, l.id, tanggal) >= l.kuotaHarian) {
        throw new Ditolak(t.kuotaHabis);
      }

      const nomor = repo.nomorTerbesar(tx, l.id, tanggal) + 1;
      return repo.tambahTiket(tx, {
        instansiId: inst.id,
        layananId: l.id,
        tanggalAntrian: tanggal,
        nomorUrut: nomor,
        kodeTampil: kodeTampil(l.awalan, nomor),
        kodePublik: kodePublikBaru(),
        prioritas: m.prioritas && inst.prioritasAktif ? 1 : 0,
        namaPengunjung: m.nama,
        noHp: m.noHp,
        idPengunjung: m.idPengunjung,
        dibuatPada: kini,
        diubahPada: kini,
      });
    },
    { behavior: 'immediate' },
  );
}

/** A visitor may cancel their own ticket while it is still waiting. */
export function batalTiket(db: Db, kodePublik: string, idPengunjung: string, kini = new Date()) {
  const r = repo.cariTiketPublik(db, kodePublik);
  if (!r || r.tiket.idPengunjung !== idPengunjung) throw new Ditolak(t.tiketTidakAda, 404);
  const hasil = repo.gantiStatus(db, r.tiket.id, ['menunggu'], 'dibatalkan', { diubahPada: kini });
  if (!hasil) throw new Ditolak(t.tidakBisaBatal);
  return hasil;
}

// No server imports: the operator screen uses this table to enable its buttons.
import type { StatusTiket } from '../db/skema.ts';

export const JENIS_AKSI = [
  'berikutnya',
  'panggil',
  'ulang',
  'mulai',
  'selesai',
  'lewati',
  'tahan',
  'transfer',
] as const;
export type JenisAksi = (typeof JENIS_AKSI)[number];

/** Statuses each action may start from. Anything else is an illegal transition. */
export const BOLEH_DARI = {
  berikutnya: ['menunggu'],
  panggil: ['menunggu', 'ditahan', 'dilewati'],
  ulang: ['dipanggil'],
  mulai: ['dipanggil'],
  selesai: ['dilayani'],
  lewati: ['dipanggil'],
  tahan: ['dipanggil', 'dilayani'],
  transfer: ['dipanggil', 'dilayani'],
} as const satisfies Record<JenisAksi, readonly StatusTiket[]>;

export const bolehDari = (aksi: JenisAksi, status: StatusTiket) =>
  (BOLEH_DARI[aksi] as readonly StatusTiket[]).includes(status);

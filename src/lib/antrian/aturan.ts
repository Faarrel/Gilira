// No server imports: the operator screen uses this table to enable its buttons.
import type { StatusTiket } from '../db/skema.ts';

export type JenisAksi = 'berikutnya' | 'panggil' | 'ulang' | 'selesai' | 'lewati';

/** Statuses each action may start from. Anything else is an illegal transition. */
export const BOLEH_DARI = {
  berikutnya: ['menunggu'],
  panggil: ['menunggu', 'ditahan', 'dilewati'],
  ulang: ['dipanggil'],
  // No separate "start serving" step: finish straight from the call. `dilayani` stays
  // accepted for tickets from before the step was dropped.
  selesai: ['dipanggil', 'dilayani'],
  lewati: ['dipanggil'],
} as const satisfies Record<JenisAksi, readonly StatusTiket[]>;

export const bolehDari = (aksi: JenisAksi, status: StatusTiket) =>
  (BOLEH_DARI[aksi] as readonly StatusTiket[]).includes(status);

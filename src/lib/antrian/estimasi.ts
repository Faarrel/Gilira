import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';

const SAMPEL = 20;
const MIN_SAMPEL = 5;

/** Mean service time of the last 20 finished tickets, or the default with fewer than 5. */
export function rataDurasi(q: Kueri, layananId: number, defaultDetik: number) {
  const d = repo.durasiTerakhir(q, layananId, SAMPEL);
  return d.length < MIN_SAMPEL ? defaultDetik : d.reduce((a, b) => a + b, 0) / d.length;
}

/** Mean duration x tickets ahead / active counters serving the layanan (at least 1). */
export function estimasiDetik(q: Kueri, layananId: number, diDepan: number, defaultDetik: number) {
  if (diDepan <= 0) return 0;
  const loket = Math.max(1, repo.hitungLoketAktif(q, layananId));
  return (rataDurasi(q, layananId, defaultDetik) * diDepan) / loket;
}

// No server imports here: the ticket page script uses these in the browser too.

/** A + 12 -> "A012". Past 999 the number keeps growing without padding. */
// Top-level paths of pages and public/ files: a layanan lives at /<slug> next to them.
export const SLUG_TERPAKAI = [
  'admin',
  'api',
  'audio',
  'fonts',
  'kiosk',
  'login',
  'logo',
  'monitor',
  'operator',
  'qr',
  'ticket',
  'unggahan',
];
export const SLUG_SAH = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Poli Gigi & Mulut" -> "poli-gigi-mulut": lowercase ASCII words joined by "-". */
export const buatSlug = (nama: string) =>
  nama
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');

export const kodeTampil = (awalan: string, nomor: number) =>
  awalan + String(nomor).padStart(3, '0');

/** Rounded wait text, e.g. "sekitar 10 menit". */
export function formatEstimasi(detik: number) {
  if (detik <= 0) return 'sebentar lagi';
  let menit = Math.max(1, Math.round(detik / 60));
  if (menit >= 10) menit = Math.round(menit / 5) * 5;
  if (menit < 60) return `sekitar ${menit} menit`;
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return `sekitar ${jam} jam${sisa ? ` ${sisa} menit` : ''}`;
}

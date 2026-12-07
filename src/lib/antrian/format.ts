// No server imports here: the ticket page script uses these in the browser too.

/** A + 12 -> "A012". Past 999 the number keeps growing without padding. */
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

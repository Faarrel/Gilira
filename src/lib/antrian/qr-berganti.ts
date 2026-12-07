import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Rotating QR codes. A QR screen shows `/<layanan>?t=<token>`; the token names a 30-second
 * window and is signed, so it cannot be made up and goes stale on its own. Scanning trades it
 * for a short-lived permit cookie; only that permit lets the visitor take a number.
 *
 * shortcut: the key lives in memory, so a restart voids open permits (visitors scan again)
 * and two server processes would not accept each other's tokens; move it to an env var then.
 */
const KUNCI = randomBytes(32);

export const JENDELA_MS = 30_000;
/** The window on screen plus two before it: a scan just before a change still counts. */
const JENDELA_BERLAKU = 3;
export const UMUR_IZIN_MS = 10 * 60_000;
export const COOKIE_IZIN = 'gilira_izin';

const tanda = (isi: string) => createHmac('sha256', KUNCI).update(isi).digest('base64url');

function sama(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const jendela = (kini: number) => Math.floor(kini / JENDELA_MS);

export function tokenQr(layananId: number, kini = Date.now()) {
  const j = jendela(kini).toString(36);
  return `${j}.${tanda(`qr:${layananId}:${j}`)}`;
}

/** Milliseconds until the token on screen changes. */
export const sisaJendelaMs = (kini = Date.now()) => JENDELA_MS - (kini % JENDELA_MS);

export function tokenQrSah(token: string, layananId: number, kini = Date.now()) {
  const [j, t] = token.split('.');
  if (!j || !t) return false;
  const umur = jendela(kini) - parseInt(j, 36);
  return umur >= 0 && umur < JENDELA_BERLAKU && sama(t, tanda(`qr:${layananId}:${j}`));
}

/** Cookie value that lets this browser take a number for `layananId` until it expires. */
export function izinBaru(layananId: number, kini = Date.now()) {
  const isi = `${layananId}.${(kini + UMUR_IZIN_MS).toString(36)}`;
  return `${isi}.${tanda(`izin:${isi}`)}`;
}

export function izinSah(nilai: string | undefined, layananId: number, kini = Date.now()) {
  const [id, habis, t] = (nilai ?? '').split('.');
  if (!id || !habis || !t) return false;
  return (
    Number(id) === layananId && parseInt(habis, 36) > kini && sama(t, tanda(`izin:${id}.${habis}`))
  );
}

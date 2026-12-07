import type { AstroCookies } from 'astro';
import { randomBytes } from 'node:crypto';
import { opsiCookie } from '../http.ts';

export const COOKIE_PENGUNJUNG = 'gilira_pengunjung';
const SETAHUN_MS = 365 * 24 * 60 * 60 * 1000;

export const idPengunjung = (cookies: AstroCookies) => cookies.get(COOKIE_PENGUNJUNG)?.value;

export const idPengunjungBaru = () => randomBytes(16).toString('base64url');

/** The visitor's random id, creating the year-long cookie on first use. */
export function pastikanPengunjung(cookies: AstroCookies) {
  const ada = idPengunjung(cookies);
  if (ada) return ada;
  const baru = idPengunjungBaru();
  cookies.set(COOKIE_PENGUNJUNG, baru, opsiCookie(new Date(Date.now() + SETAHUN_MS)));
  return baru;
}

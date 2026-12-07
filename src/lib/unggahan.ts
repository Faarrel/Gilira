import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Same limit as the picker in the browser: the WebP it sends is far smaller in practice. */
export const MAKS_UNGGAHAN = 2 * 1024 * 1024;
export const AWALAN_URL = '/unggahan/';
const NAMA_SAH = /^logo-\d+-[a-f0-9]{16}\.webp$/;

/** Uploads live next to the database, so one backup of the data folder covers both. */
const folder = () => join(dirname(process.env.DATABASE_PATH ?? './data/gilira.db'), 'unggahan');

/** A WebP file starts with "RIFF", 4 size bytes, then "WEBP". */
export const apakahWebp = (b: Uint8Array) =>
  b.length > 12 &&
  String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' &&
  String.fromCharCode(...b.subarray(8, 12)) === 'WEBP';

/** Stores a logo under a fresh random name (so it can be cached forever) and returns its URL. */
export function simpanLogo(instansiId: number, isi: Uint8Array) {
  const nama = `logo-${instansiId}-${randomBytes(8).toString('hex')}.webp`;
  mkdirSync(folder(), { recursive: true });
  writeFileSync(join(folder(), nama), isi);
  return AWALAN_URL + nama;
}

/** Deletes an uploaded file by its URL. External logo URLs are left alone. */
export function hapusUnggahan(url: string | null) {
  const nama = url?.startsWith(AWALAN_URL) ? url.slice(AWALAN_URL.length) : '';
  if (NAMA_SAH.test(nama)) rmSync(join(folder(), nama), { force: true });
}

/** File contents, or null for an unknown or malformed name (no path traversal). */
export function bacaUnggahan(nama: string) {
  if (!NAMA_SAH.test(nama)) return null;
  try {
    return readFileSync(join(folder(), nama));
  } catch {
    return null;
  }
}

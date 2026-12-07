import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db/index.ts';
import * as repo from '../db/repo.ts';

export const COOKIE_SESI = 'gilira_sesi';
export const UMUR_SESI_MS = 12 * 60 * 60 * 1000;
// Extend at most once an hour so that not every request writes to the database.
const JEDA_PERPANJANG_MS = 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Secure in production unless COOKIE_SECURE=0 (plain-HTTP LAN install without a TLS proxy).
const cookieAman = () => import.meta.env.PROD && process.env.COOKIE_SECURE !== '0';

export const opsiCookie = (kedaluwarsa: Date) =>
  ({
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieAman(),
    expires: kedaluwarsa,
  }) as const;

export function buatSesi(db: Db, penggunaId: number, kini = new Date()) {
  const token = randomBytes(32).toString('base64url');
  const kedaluwarsa = new Date(kini.getTime() + UMUR_SESI_MS);
  repo.hapusSesiKedaluwarsa(db, kini);
  repo.tambahSesi(db, { penggunaId, hashIdSesi: hashToken(token), kedaluwarsaPada: kedaluwarsa });
  return { token, kedaluwarsa };
}

export function periksaSesi(db: Db, token: string, kini = new Date()) {
  const hasil = repo.cariSesi(db, hashToken(token));
  if (!hasil) return null;
  if (hasil.sesi.kedaluwarsaPada <= kini || !hasil.pengguna.aktif) {
    repo.hapusSesi(db, hasil.sesi.hashIdSesi);
    return null;
  }

  let diperpanjang: Date | null = null;
  const sisa = hasil.sesi.kedaluwarsaPada.getTime() - kini.getTime();
  if (sisa < UMUR_SESI_MS - JEDA_PERPANJANG_MS) {
    diperpanjang = new Date(kini.getTime() + UMUR_SESI_MS);
    repo.perpanjangSesi(db, hasil.sesi.id, diperpanjang);
  }

  const { id, instansiId, nama, username, peran } = hasil.pengguna;
  return { pengguna: { id, instansiId, nama, username, peran }, diperpanjang };
}

export const akhiriSesi = (db: Db, token: string) => repo.hapusSesi(db, hashToken(token));

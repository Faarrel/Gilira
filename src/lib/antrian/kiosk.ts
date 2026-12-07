import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';

/**
 * Kiosks are devices an admin creates, each with a secret token, like monitors. Only a valid
 * token turns a page into kiosk mode: a kiosk skips the per-IP limit, the rotating QR and the
 * location check, so it must not be something a visitor can switch on by editing the address.
 */
export function kioskSah(q: Kueri, token: unknown, layananId?: number) {
  if (typeof token !== 'string' || !token || token.length > 100) return null;
  const p = repo.cariPerangkatMonitor(q, token, 'kiosk');
  if (!p?.aktif) return null;
  if (layananId !== undefined && !p.layananDitampilkan.includes(layananId)) return null;
  return p;
}

const kertasSah = (kertas: string | null) => (kertas === '58' ? '58' : '80');

/** Query string that keeps a page in kiosk mode. */
export const akhiranKiosk = (token: string, kertas: string | null) =>
  `?kiosk=${encodeURIComponent(token)}&kertas=${kertasSah(kertas)}`;

/** The kiosk's start screen: its layanan, or straight into the only one. */
export const berandaKiosk = (token: string, kertas: string | null) =>
  `/kiosk/${encodeURIComponent(token)}${kertasSah(kertas) === '58' ? '?kertas=58' : ''}`;

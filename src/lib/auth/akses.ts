import type { Peran } from '../db/skema.ts';

/** Roles allowed on a route pattern, or null when the route is public. */
export function peranUntuk(pola: string): readonly Peran[] | null {
  const area = /^\/(?:\[instansi\]|api)\/(admin|operator)(?:\/|$)/.exec(pola)?.[1];
  if (!area) return null;
  // Admin configures, the counter staff call: separate roles (admin does not call tickets).
  if (area === 'operator') return ['supervisor', 'operator'];
  return /\/admin\/laporan(?:\/|$)/.test(pola) ? ['admin', 'supervisor'] : ['admin'];
}

export const halamanAwal = (slug: string, peran: Peran) =>
  `/${slug}/${peran === 'admin' ? 'admin' : 'operator'}`;

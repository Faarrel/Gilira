import type { Peran } from '../db/skema.ts';

/** Roles allowed on a route pattern, or null when the route is public. */
export function peranUntuk(pola: string): readonly Peran[] | null {
  const area = /^\/(?:api\/)?(admin|operator)(?:\/|$)/.exec(pola)?.[1];
  if (!area) return null;
  // Admin configures, the counter staff call: separate roles (admin does not call tickets).
  return area === 'operator' ? ['operator'] : ['admin'];
}

export const halamanAwal = (peran: Peran) => (peran === 'admin' ? '/admin' : '/operator');

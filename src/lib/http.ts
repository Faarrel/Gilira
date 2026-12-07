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

/** Origin printed in QR codes and links: ALAMAT_PUBLIK, else the one this request came in on. */
export const alamatPublik = (url: URL) =>
  process.env.ALAMAT_PUBLIK?.trim().replace(/\/+$/, '') || url.origin;

export const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(data, { status, headers });

/** Client IP. X-Forwarded-For counts only behind our own reverse proxy (TRUST_PROXY=1). */
// Kiosks and guest Wi-Fi shared by many visitors (IP_KIOSK): no per-IP limit, and they are on
// site by definition, so the location and QR checks do not apply.
const IP_KIOSK = new Set(
  (process.env.IP_KIOSK ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);
export const ipKiosk = (ip: string) => IP_KIOSK.has(ip);

export function ipKlien(context: { request: Request; clientAddress: string }) {
  if (process.env.TRUST_PROXY === '1') {
    // The last entry is the one our proxy appended; earlier ones come from the client.
    const ip = context.request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
    if (ip) return ip;
  }
  return context.clientAddress;
}

/**
 * CSRF check against the Host header, not `url.origin`: Astro reports the host as
 * "localhost" unless domains are configured, which would reject every LAN client.
 */
export function asalSah(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host || !URL.canParse(origin)) return false;
  return new URL(origin).host === host;
}

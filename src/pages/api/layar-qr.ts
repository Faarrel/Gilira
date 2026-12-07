import type { APIRoute } from 'astro';
import { keadaanLayarQr } from '../../lib/antrian/layar-qr.ts';
import { db } from '../../lib/db/app.ts';
import { alamatPublik, json } from '../../lib/http.ts';
import { teks } from '../../lib/teks.ts';

/** The codes a QR screen shows now. Public: the screen's token is the key. */
export const GET: APIRoute = ({ url }) => {
  const data = keadaanLayarQr(db, url.searchParams.get('token') ?? '', alamatPublik(url));
  if (!data) return json({ pesan: teks.galat.dilarang }, 404);
  return json(data, 200, { 'Cache-Control': 'no-store' });
};

import type { APIRoute } from 'astro';
import { statusTiket } from '../../../../lib/antrian/info.ts';
import { idPengunjung } from '../../../../lib/antrian/pengunjung.ts';
import { db } from '../../../../lib/db/app.ts';
import { json } from '../../../../lib/http.ts';
import { teks } from '../../../../lib/teks.ts';

/** Public ticket status, polled by the ticket page. */
export const GET: APIRoute = ({ params, cookies }) => {
  const status = statusTiket(db, params.kode!, idPengunjung(cookies));
  if (!status) return json({ pesan: teks.ambil.tiketTidakAda }, 404);
  return json(status, 200, { 'Cache-Control': 'no-store' });
};

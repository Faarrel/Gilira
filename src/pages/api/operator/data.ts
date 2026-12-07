import type { APIRoute } from 'astro';
import { dataOperator } from '../../../lib/antrian/operator.ts';
import { db } from '../../../lib/db/app.ts';
import { json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';

/** Queue state for one counter. Access is checked in src/middleware.ts. */
export const GET: APIRoute = ({ url, locals }) => {
  const loketId = Number(url.searchParams.get('loket'));
  const data = Number.isInteger(loketId) && dataOperator(db, locals.pengguna!.instansiId, loketId);
  if (!data) return json({ pesan: teks.operator.galat.loketTidakAda }, 404);
  return json(data);
};

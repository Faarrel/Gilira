import type { APIRoute } from 'astro';
import { dataOperator } from '../../../lib/antrian/operator.ts';
import { db } from '../../../lib/db/app.ts';
import { json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';

/** Queue state for the user's own counter. Access is checked in src/middleware.ts. */
export const GET: APIRoute = ({ locals }) => {
  const { instansiId, loketId } = locals.pengguna!;
  const data = loketId && dataOperator(db, instansiId, loketId);
  if (!data) return json({ pesan: teks.operator.galat.loketTidakAda }, 404);
  return json(data);
};

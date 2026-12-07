import type { APIRoute } from 'astro';
import { akhiriSesi, COOKIE_SESI } from '../../../lib/auth/sesi.ts';
import { db } from '../../../lib/db/app.ts';
import { json } from '../../../lib/http.ts';

export const POST: APIRoute = (context) => {
  const token = context.cookies.get(COOKIE_SESI)?.value;
  if (token) akhiriSesi(db, token);
  context.cookies.delete(COOKIE_SESI, { path: '/' });
  return json({ ok: true });
};

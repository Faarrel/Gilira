import type { APIContext, MiddlewareNext } from 'astro';
import { peranUntuk } from './lib/auth/akses.ts';
import { COOKIE_SESI, opsiCookie, periksaSesi } from './lib/auth/sesi.ts';
import { db } from './lib/db/app.ts';
import { cariInstansi } from './lib/db/repo.ts';
import { asalSah, json } from './lib/http.ts';
import { teks } from './lib/teks.ts';

const METODE_AMAN = new Set(['GET', 'HEAD', 'OPTIONS']);

async function jaga(context: APIContext, next: MiddlewareNext): Promise<Response> {
  if (!METODE_AMAN.has(context.request.method) && !asalSah(context.request)) {
    return json({ pesan: teks.galat.asal }, 403);
  }

  const peran = peranUntuk(context.routePattern);
  if (!peran) return next();

  const token = context.cookies.get(COOKIE_SESI)?.value;
  const sesi = token ? periksaSesi(db, token) : null;
  if (token && sesi?.diperpanjang) {
    context.cookies.set(COOKIE_SESI, token, opsiCookie(sesi.diperpanjang, import.meta.env.PROD));
  }

  const api = context.routePattern.startsWith('/api/');
  let pengguna = sesi?.pengguna;
  if (!api) {
    const instansi = cariInstansi(db, context.params.instansi ?? '');
    if (!instansi) return new Response('404', { status: 404 });
    // A session from another instansi does not count here.
    if (pengguna?.instansiId !== instansi.id) pengguna = undefined;
  }

  if (!pengguna) {
    return api
      ? json({ pesan: teks.galat.belumMasuk }, 401)
      : context.redirect(`/${context.params.instansi}/masuk`);
  }
  if (!peran.includes(pengguna.peran)) {
    return api
      ? json({ pesan: teks.galat.dilarang }, 403)
      : new Response(teks.galat.dilarang, {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
  }

  context.locals.pengguna = pengguna;
  const respons = await next();
  respons.headers.set('Cache-Control', 'no-store');
  return respons;
}

export async function onRequest(context: APIContext, next: MiddlewareNext) {
  const respons = await jaga(context, next);
  respons.headers.set('X-Content-Type-Options', 'nosniff');
  respons.headers.set('Referrer-Policy', 'same-origin');
  respons.headers.set('X-Frame-Options', 'DENY');
  return respons;
}

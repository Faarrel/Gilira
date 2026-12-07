import type { APIRoute } from 'astro';
import { bacaFilter, csvLaporan } from '../../../lib/antrian/laporan.ts';
import { db } from '../../../lib/db/app.ts';
import * as repo from '../../../lib/db/repo.ts';
import { json } from '../../../lib/http.ts';
import { waktuLokal } from '../../../lib/waktu.ts';

/** Report rows as CSV. Admin and supervisor only (src/middleware.ts). */
export const GET: APIRoute = ({ url, locals }) => {
  const inst = repo.cariInstansiId(db, locals.pengguna!.instansiId)!;
  const f = bacaFilter(url.searchParams, waktuLokal(new Date(), inst.zonaWaktu).tanggal);
  if (f.galat) return json({ pesan: f.galat }, 400);
  const baris = repo.tiketLaporan(db, inst.id, f.dari, f.sampai, f.layananId);
  return new Response(csvLaporan(baris, inst.zonaWaktu), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="laporan-${inst.slug}-${f.dari}_${f.sampai}.csv"`,
    },
  });
};

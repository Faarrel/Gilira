import type { APIRoute } from 'astro';
import { bacaFilter, laporan } from '../../../lib/antrian/laporan.ts';
import { pdfLaporan } from '../../../lib/antrian/laporan-pdf.ts';
import { db } from '../../../lib/db/app.ts';
import * as repo from '../../../lib/db/repo.ts';
import { json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';
import { waktuLokal } from '../../../lib/waktu.ts';

/** Report as a PDF file. Admin and supervisor only (src/middleware.ts). */
export const GET: APIRoute = async ({ url, locals }) => {
  const inst = repo.cariInstansiId(db, locals.pengguna!.instansiId)!;
  const f = bacaFilter(url.searchParams, waktuLokal(new Date(), inst.zonaWaktu).tanggal);
  if (f.galat) return json({ pesan: f.galat }, 400);
  // Dates are plain calendar days: format them in UTC so they never shift.
  const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
  const hari = (s: string) => tgl.format(new Date(`${s}T00:00:00Z`));
  const layanan = f.layananId && repo.cariLayanan(db, inst.id, f.layananId);
  const isi = await pdfLaporan(laporan(db, inst.id, inst.zonaWaktu, f), {
    instansi: inst.nama,
    periode: f.dari === f.sampai ? hari(f.dari) : `${hari(f.dari)} – ${hari(f.sampai)}`,
    layanan: layanan ? layanan.nama : teks.laporan.semua,
    dibuat: new Intl.DateTimeFormat('id-ID', {
      timeZone: inst.zonaWaktu,
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date()),
  });
  return new Response(new Uint8Array(isi), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-${inst.slug}-${f.dari}_${f.sampai}.pdf"`,
    },
  });
};

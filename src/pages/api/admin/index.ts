import type { APIRoute } from 'astro';
import { jalankanAdmin, pesanSalah, skemaAdmin } from '../../../lib/admin/aksi.ts';
import { Ditolak } from '../../../lib/antrian/galat.ts';
import { kabarkan } from '../../../lib/bus/index.ts';
import { db } from '../../../lib/db/app.ts';
import { json } from '../../../lib/http.ts';

/** Runs one admin change. Admin role is enforced in src/middleware.ts. */
export const POST: APIRoute = async ({ request, locals }) => {
  const masukan = skemaAdmin.safeParse(await request.json().catch(() => null));
  if (!masukan.success) return json({ pesan: pesanSalah(masukan.error) }, 400);

  const { id: penggunaId, instansiId } = locals.pengguna!;
  try {
    const hasil = await jalankanAdmin(db, { instansiId, penggunaId }, masukan.data);
    // Every open screen recomputes its view, so settings apply without a reload.
    kabarkan(instansiId, 'pengaturan.diubah', {});
    return json(hasil);
  } catch (e) {
    if (!(e instanceof Ditolak)) throw e;
    return json({ pesan: e.message }, e.status);
  }
};

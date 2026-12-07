import type { APIRoute } from 'astro';
import { Ditolak } from '../../../lib/antrian/galat.ts';
import { dataOperator, eventAksi, jalankanAksi, skemaAksi } from '../../../lib/antrian/operator.ts';
import { kabarkan } from '../../../lib/bus/index.ts';
import { db } from '../../../lib/db/app.ts';
import { json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';

/** Runs one operator action and answers with the counter's fresh state. */
export const POST: APIRoute = async ({ request, locals }) => {
  const { id: penggunaId, instansiId, loketId } = locals.pengguna!;
  if (!loketId) return json({ pesan: teks.operator.galat.loketTidakAda }, 403);
  // The counter comes from the account, never from the request.
  const body = await request.json().catch(() => null);
  const masukan = skemaAksi.safeParse({ ...body, loketId });
  if (!masukan.success) return json({ pesan: teks.galat.masukan }, 400);

  try {
    const tiket = jalankanAksi(db, { instansiId, penggunaId }, masukan.data);
    // After the commit inside jalankanAksi, never before.
    const e = eventAksi(db, instansiId, masukan.data, tiket);
    kabarkan(instansiId, e.nama, e.data);
    return json({
      tiket: { id: tiket.id, kodeTampil: tiket.kodeTampil },
      data: dataOperator(db, instansiId, masukan.data.loketId),
    });
  } catch (e) {
    if (!(e instanceof Ditolak)) throw e;
    return json(
      { pesan: e.message, data: dataOperator(db, instansiId, masukan.data.loketId) },
      e.status,
    );
  }
};

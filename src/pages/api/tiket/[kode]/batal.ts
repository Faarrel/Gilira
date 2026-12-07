import type { APIRoute } from 'astro';
import { batalTiket } from '../../../../lib/antrian/ambil.ts';
import { Ditolak } from '../../../../lib/antrian/galat.ts';
import { idPengunjung } from '../../../../lib/antrian/pengunjung.ts';
import { db } from '../../../../lib/db/app.ts';
import { json } from '../../../../lib/http.ts';
import { teks } from '../../../../lib/teks.ts';

/** The visitor cancels their own waiting ticket. */
export const POST: APIRoute = ({ params, cookies }) => {
  const pengunjung = idPengunjung(cookies);
  if (!pengunjung) return json({ pesan: teks.ambil.tiketTidakAda }, 404);
  try {
    batalTiket(db, params.kode!, pengunjung);
    return json({ ok: true });
  } catch (e) {
    if (!(e instanceof Ditolak)) throw e;
    return json({ pesan: e.message }, e.status);
  }
};

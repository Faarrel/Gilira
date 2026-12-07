import type { APIRoute } from 'astro';
import { kabarkan } from '../../../lib/bus/index.ts';
import { db } from '../../../lib/db/app.ts';
import * as repo from '../../../lib/db/repo.ts';
import { json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';
import { apakahWebp, hapusUnggahan, MAKS_UNGGAHAN, simpanLogo } from '../../../lib/unggahan.ts';

const t = teks.admin.pengaturan;

/**
 * Logo upload. The browser converts the picked image to WebP and sends the raw bytes.
 * Admin role and Origin are enforced in src/middleware.ts.
 */
export const POST: APIRoute = async ({ request, locals }) => {
  if (Number(request.headers.get('content-length') ?? 0) > MAKS_UNGGAHAN) {
    return json({ pesan: t.logoBesar }, 413);
  }
  const isi = new Uint8Array(await request.arrayBuffer());
  if (isi.length > MAKS_UNGGAHAN) return json({ pesan: t.logoBesar }, 413);
  if (!apakahWebp(isi)) return json({ pesan: t.logoBukanWebp }, 400);

  const { id: penggunaId, instansiId } = locals.pengguna!;
  const lama = repo.cariInstansiId(db, instansiId)!.logoUrl;
  const logoUrl = simpanLogo(instansiId, isi);
  db.transaction((tx) => {
    repo.ubahInstansi(tx, instansiId, { logoUrl });
    repo.catatAudit(tx, {
      instansiId,
      penggunaId,
      aksi: 'logo.simpan',
      detail: { ukuran: isi.length },
    });
  });
  hapusUnggahan(lama);
  kabarkan(instansiId, 'pengaturan.diubah', {});
  return json({ pesan: teks.admin.tersimpan, logoUrl });
};

export const DELETE: APIRoute = ({ locals }) => {
  const { id: penggunaId, instansiId } = locals.pengguna!;
  const lama = repo.cariInstansiId(db, instansiId)!.logoUrl;
  db.transaction((tx) => {
    repo.ubahInstansi(tx, instansiId, { logoUrl: null });
    repo.catatAudit(tx, { instansiId, penggunaId, aksi: 'logo.hapus', detail: {} });
  });
  hapusUnggahan(lama);
  kabarkan(instansiId, 'pengaturan.diubah', {});
  return json({ pesan: teks.admin.tersimpan });
};

import type { APIRoute } from 'astro';
import { halamanAwal } from '../../../lib/auth/akses.ts';
import { cocokPassword } from '../../../lib/auth/password.ts';
import { buatSesi, COOKIE_SESI, opsiCookie } from '../../../lib/auth/sesi.ts';
import { skemaMasuk } from '../../../lib/auth/validasi.ts';
import { buatPembatas } from '../../../lib/batas-laju.ts';
import { db } from '../../../lib/db/app.ts';
import * as repo from '../../../lib/db/repo.ts';
import { ipKlien, json } from '../../../lib/http.ts';
import { teks } from '../../../lib/teks.ts';

const perIp = buatPembatas(5);
const perAkun = buatPembatas(5);
const terlaluSering = () => json({ pesan: teks.masuk.terlaluSering }, 429, { 'Retry-After': '60' });

export const POST: APIRoute = async (context) => {
  if (!perIp(ipKlien(context))) return terlaluSering();

  const masukan = skemaMasuk.safeParse(await context.request.json().catch(() => null));
  if (!masukan.success) return json({ pesan: teks.galat.masukan }, 400);
  const { instansi: slug, username, password } = masukan.data;
  if (!perAkun(`${slug}:${username}`)) return terlaluSering();

  const instansi = repo.cariInstansi(db, slug);
  const pengguna = instansi && repo.cariPengguna(db, instansi.id, username);
  const cocok = await cocokPassword(pengguna?.hashPassword, password);
  if (!instansi || !pengguna?.aktif || !cocok) return json({ pesan: teks.masuk.salah }, 401);

  const { token, kedaluwarsa } = buatSesi(db, pengguna.id);
  context.cookies.set(COOKIE_SESI, token, opsiCookie(kedaluwarsa, import.meta.env.PROD));
  repo.catatAudit(db, { instansiId: instansi.id, penggunaId: pengguna.id, aksi: 'masuk' });
  return json({ tujuan: halamanAwal(instansi.slug, pengguna.peran) });
};

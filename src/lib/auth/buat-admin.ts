import { z } from 'zod';
import type { Db } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import { hashPassword } from './password.ts';
import { skemaPassword, skemaUsername } from './validasi.ts';

const skema = z.object({
  instansi: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.')
    .refine((s) => s !== 'api', 'Slug "api" tidak boleh dipakai.'),
  namaInstansi: z.string().trim().min(1).optional(),
  username: skemaUsername,
  nama: z.string().trim().min(1, 'Nama wajib diisi.'),
  password: skemaPassword.min(8, 'Password minimal 8 karakter.'),
});

export async function buatAdmin(db: Db, masukan: z.input<typeof skema>) {
  const data = skema.parse(masukan);
  const hash = await hashPassword(data.password);

  let instansi = repo.cariInstansi(db, data.instansi);
  if (!instansi) {
    if (!data.namaInstansi) throw new Error('Instansi tidak ada. Beri --nama-instansi.');
    instansi = repo.tambahInstansi(db, { slug: data.instansi, nama: data.namaInstansi });
  }
  if (repo.cariPengguna(db, instansi.id, data.username)) {
    throw new Error('Username sudah dipakai.');
  }

  const baru = repo.tambahPengguna(db, {
    instansiId: instansi.id,
    nama: data.nama,
    username: data.username,
    hashPassword: hash,
    peran: 'admin',
  });
  repo.catatAudit(db, { instansiId: instansi.id, penggunaId: baru.id, aksi: 'buat_admin' });
  return baru;
}

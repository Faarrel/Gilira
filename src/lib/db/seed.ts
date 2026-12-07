import { WARNA_BAWAAN } from '../warna.ts';
import type { Db } from './index.ts';
import { randomBytes } from 'node:crypto';
import {
  instansi,
  jamOperasional,
  layanan,
  loket,
  loketLayanan,
  pengaturanMonitor,
  perangkatMonitor,
} from './skema.ts';

/** Sample data. Does nothing if any instansi already exists. */
export function seed(db: Db): boolean {
  return db.transaction(
    (tx) => {
      if (tx.select().from(instansi).limit(1).get()) return false;

      const { id: instansiId } = tx
        .insert(instansi)
        .values({ slug: 'contoh', nama: 'Klinik Contoh', warnaUtama: WARNA_BAWAAN })
        .returning()
        .get();

      tx.insert(jamOperasional)
        .values(
          [0, 1, 2, 3, 4, 5, 6].map((hari) => ({
            instansiId,
            hari,
            buka: '08:00',
            tutup: '16:00',
            libur: hari === 0,
          })),
        )
        .run();

      const daftarLayanan = tx
        .insert(layanan)
        .values([
          { instansiId, nama: 'Pendaftaran', awalan: 'A', urutanTampil: 1 },
          { instansiId, nama: 'Farmasi', awalan: 'B', urutanTampil: 2 },
        ])
        .returning()
        .all();

      const daftarLoket = tx
        .insert(loket)
        .values([
          { instansiId, nama: 'Loket 1', nomorTampil: 1 },
          { instansiId, nama: 'Loket 2', nomorTampil: 2 },
        ])
        .returning()
        .all();

      tx.insert(loketLayanan)
        .values(
          daftarLoket.flatMap((l) =>
            daftarLayanan.map((s) => ({ loketId: l.id, layananId: s.id })),
          ),
        )
        .run();

      tx.insert(perangkatMonitor)
        .values({
          instansiId,
          nama: 'TV ruang tunggu',
          token: randomBytes(32).toString('base64url'), // 256 bits
        })
        .run();
      tx.insert(pengaturanMonitor)
        .values({
          instansiId,
          teksBerjalan: 'Selamat datang di Klinik Contoh. Siapkan kartu identitas Anda.',
        })
        .run();

      return true;
    },
    { behavior: 'immediate' },
  );
}

import { z } from 'zod';
import type { Db, Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import type { StatusTiket, Tiket } from '../db/skema.ts';
import type { DataPanggilan, NamaEvent } from '../bus/nama.ts';
import { teks } from '../teks.ts';
import { waktuLokal } from '../waktu.ts';
import { kodePublikBaru } from './ambil.ts';
import { BOLEH_DARI, bolehDari, type JenisAksi } from './aturan.ts';
import { kodeTampil } from './format.ts';
import { Ditolak } from './galat.ts';

const t = teks.operator.galat;

export const skemaAksi = z.discriminatedUnion('aksi', [
  z.object({ aksi: z.literal('berikutnya'), loketId: z.number().int() }),
  z.object({
    aksi: z.enum(['ulang', 'mulai', 'selesai', 'lewati', 'tahan', 'panggil']),
    loketId: z.number().int(),
    tiketId: z.number().int(),
  }),
  z.object({
    aksi: z.literal('transfer'),
    loketId: z.number().int(),
    tiketId: z.number().int(),
    layananId: z.number().int(),
  }),
]);
export type Aksi = z.output<typeof skemaAksi>;
export { BOLEH_DARI, type JenisAksi };

interface Pelaku {
  instansiId: number;
  penggunaId: number;
}

/**
 * Runs one operator action in a single IMMEDIATE transaction, so the read of the queue and
 * the write cannot interleave with another operator. Publish events only after it returns.
 */
export function jalankanAksi(db: Db, pelaku: Pelaku, a: Aksi, kini = new Date()): Tiket {
  return db.transaction((tx) => aksi(tx, pelaku, a, kini), { behavior: 'immediate' });
}

function aksi(tx: Kueri, pelaku: Pelaku, a: Aksi, kini: Date): Tiket {
  const loket = repo.cariLoket(tx, pelaku.instansiId, a.loketId);
  if (!loket?.aktif) throw new Ditolak(t.loketTidakAda, 404);
  const inst = repo.cariInstansiId(tx, pelaku.instansiId)!;
  const { tanggal } = waktuLokal(kini, inst.zonaWaktu);

  const panggil = (tiket: Tiket) => {
    if (repo.tiketDiLoket(tx, loket.id, tanggal)) throw new Ditolak(t.masihAktif);
    const hasil = ubah(tiket, 'dipanggil', {
      loketId: loket.id,
      dipanggilPada: kini,
      jumlahDipanggil: tiket.jumlahDipanggil + 1,
    });
    repo.tambahPanggilan(tx, {
      tiketId: tiket.id,
      loketId: loket.id,
      penggunaId: pelaku.penggunaId,
      dipanggilPada: kini,
      jenis: a.aksi === 'ulang' ? 'ulang' : 'baru',
    });
    return hasil;
  };

  const ubah = (tiket: Tiket, ke: StatusTiket, data: Partial<Tiket> = {}) => {
    const dari: readonly StatusTiket[] = BOLEH_DARI[a.aksi];
    const hasil = repo.gantiStatus(tx, tiket.id, dari, ke, { ...data, diubahPada: kini });
    if (!hasil) throw new Ditolak(t.transisi(a.aksi, tiket.status));
    return hasil;
  };

  if (a.aksi === 'berikutnya') {
    const [berikut] = repo.tiketUntukLoket(tx, loket.id, tanggal, ['menunggu'], 1);
    if (!berikut) throw new Ditolak(t.antrianKosong, 404);
    return panggil(repo.cariTiket(tx, inst.id, berikut.id)!);
  }

  const tiket = repo.cariTiket(tx, inst.id, a.tiketId);
  if (!tiket) throw new Ditolak(t.tiketTidakAda, 404);

  if (a.aksi === 'panggil') {
    if (!repo.loketMelayani(tx, loket.id, tiket.layananId)) {
      throw new Ditolak(t.bukanLayananLoket, 403);
    }
    if (tiket.tanggalAntrian !== tanggal) throw new Ditolak(t.bukanHariIni);
    if (!bolehDari('panggil', tiket.status)) {
      throw new Ditolak(t.transisi(a.aksi, tiket.status));
    }
    return panggil(tiket);
  }

  // The remaining actions work on the ticket currently at this counter.
  if (tiket.loketId !== loket.id) throw new Ditolak(t.bukanLoketIni);

  switch (a.aksi) {
    case 'ulang': {
      const hasil = ubah(tiket, 'dipanggil', {
        dipanggilPada: kini,
        jumlahDipanggil: tiket.jumlahDipanggil + 1,
      });
      repo.tambahPanggilan(tx, {
        tiketId: tiket.id,
        loketId: loket.id,
        penggunaId: pelaku.penggunaId,
        dipanggilPada: kini,
        jenis: 'ulang',
      });
      return hasil;
    }
    case 'mulai':
      return ubah(tiket, 'dilayani', { mulaiDilayaniPada: kini });
    case 'selesai':
      return ubah(tiket, 'selesai', { selesaiPada: kini });
    case 'lewati':
      return ubah(tiket, 'dilewati');
    case 'tahan':
      return ubah(tiket, 'ditahan');
    case 'transfer': {
      const tujuan = repo.cariLayanan(tx, inst.id, a.layananId);
      if (!tujuan?.aktif || tujuan.id === tiket.layananId) throw new Ditolak(t.layananTujuan);
      if (!bolehDari('transfer', tiket.status)) {
        throw new Ditolak(t.transisi(a.aksi, tiket.status));
      }
      // Today's number in the target layanan; quota and hours do not apply to staff moves.
      const nomor = repo.nomorTerbesar(tx, tujuan.id, tanggal) + 1;
      const baru = repo.tambahTiket(tx, {
        instansiId: inst.id,
        layananId: tujuan.id,
        tanggalAntrian: tanggal,
        nomorUrut: nomor,
        kodeTampil: kodeTampil(tujuan.awalan, nomor),
        kodePublik: kodePublikBaru(),
        prioritas: tiket.prioritas,
        namaPengunjung: tiket.namaPengunjung,
        noHp: tiket.noHp,
        idPengunjung: tiket.idPengunjung,
        dibuatPada: kini,
        diubahPada: kini,
      });
      ubah(tiket, 'selesai', {
        selesaiPada: kini,
        catatan: t.catatanTransfer(baru.kodeTampil),
        transferKeId: baru.id,
      });
      return baru;
    }
  }
}

/** Everything the operator screen shows for one counter. */
export function dataOperator(q: Kueri, instansiId: number, loketId: number, kini = new Date()) {
  const loket = repo.cariLoket(q, instansiId, loketId);
  if (!loket?.aktif) return null;
  const inst = repo.cariInstansiId(q, instansiId)!;
  const { tanggal } = waktuLokal(kini, inst.zonaWaktu);
  const aktif = repo.tiketDiLoket(q, loket.id, tanggal);
  const layananAktif = aktif && repo.cariLayanan(q, instansiId, aktif.layananId);
  // Dates as epoch ms: this object is sent as JSON.
  const daftar = (status: StatusTiket[]) =>
    repo
      .tiketUntukLoket(q, loket.id, tanggal, status)
      .map((t) => ({ ...t, dibuatPada: t.dibuatPada.getTime() }));
  const menunggu = daftar(['menunggu']);

  return {
    loket: { id: loket.id, nama: loket.nama },
    aktif: aktif && {
      id: aktif.id,
      kodeTampil: aktif.kodeTampil,
      layanan: layananAktif?.nama ?? '',
      layananId: aktif.layananId,
      status: aktif.status,
      nama: aktif.namaPengunjung,
      prioritas: aktif.prioritas === 1,
      jumlahDipanggil: aktif.jumlahDipanggil,
      dipanggilPada: aktif.dipanggilPada?.getTime() ?? null,
      mulaiDilayaniPada: aktif.mulaiDilayaniPada?.getTime() ?? null,
      // Recalls are calls after the first one.
      batasUlang: aktif.jumlahDipanggil - 1 > inst.maksPanggilUlang,
    },
    menunggu: repo.layananLoket(q, loket.id).map((l) => ({
      ...l,
      tiket: menunggu.filter((m) => m.layananId === l.id),
    })),
    ditahan: daftar(['ditahan']),
    dilewati: daftar(['dilewati']),
    statistik: {
      menunggu: menunggu.length,
      dilayani: daftar(['dipanggil', 'dilayani']).length,
      selesai: repo.hitungSelesaiLoket(q, loket.id, tanggal),
    },
    layananTujuan: repo.daftarLayananAktif(q, instansiId).map((l) => ({ id: l.id, nama: l.nama })),
  };
}

export type DataOperator = NonNullable<ReturnType<typeof dataOperator>>;

/** The bus event announcing a finished action. Publish it only after the transaction commits. */
export function eventAksi(q: Kueri, instansiId: number, a: Aksi, t: Tiket) {
  if (a.aksi === 'berikutnya' || a.aksi === 'panggil' || a.aksi === 'ulang') {
    const l = repo.cariLoket(q, instansiId, a.loketId)!;
    const data: DataPanggilan = {
      tiketId: t.id,
      layananId: t.layananId,
      kodeTampil: t.kodeTampil,
      loket: l.nama,
      nomorLoket: l.nomorTampil,
      jenis: a.aksi === 'ulang' ? 'ulang' : 'baru',
    };
    return { nama: 'tiket.dipanggil', data } as const;
  }
  const nama: NamaEvent = a.aksi === 'transfer' ? 'antrian.diubah' : 'tiket.diperbarui';
  return { nama, data: { tiketId: t.id, layananId: t.layananId } };
}

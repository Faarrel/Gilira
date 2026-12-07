// Runs on the server for the first render and in the browser for live updates.
import { teks } from '../teks.ts';
import { formatEstimasi } from './format.ts';
import type { StatusTiketPublik } from './info.ts';

export function tampilanTiket(s: StatusTiketPublik) {
  const t = teks.tiket;
  const dipanggil = s.status === 'dipanggil';
  return {
    judul: dipanggil ? t.judulDipanggil(s.kodeTampil) : `${s.kodeTampil} · ${t.judul}`,
    status: teks.status[s.status],
    menunggu: s.status === 'menunggu',
    diDepan: String(s.diDepan),
    estimasi: s.estimasiDetik === null ? '' : formatEstimasi(s.estimasiDetik),
    sedangDipanggil: s.sedangDipanggil ?? t.tidakAda,
    loket: s.loket ? t.menujuLoket(s.loket) : '',
    dipanggil,
    bisaBatal: s.status === 'menunggu' && s.milikSaya,
    transfer: s.transferKe
      ? {
          teks: t.dipindah(s.transferKe.kodeTampil),
          url: `/${s.instansi}/tiket/${s.transferKe.kode}`,
        }
      : null,
  };
}

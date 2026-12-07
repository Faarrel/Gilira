import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { STATUS_TIKET } from '../db/skema.ts';
import { teks } from '../teks.ts';
import { formatDurasi, type hitungLaporan } from './laporan.ts';

type Laporan = ReturnType<typeof hitungLaporan>;
export interface InfoLaporan {
  instansi: string;
  /** e.g. "1 Desember 2026 – 8 Desember 2026" */
  periode: string;
  layanan: string;
  /** When the file was made, already formatted in the instansi time zone. */
  dibuat: string;
}

const t = teks.laporan;
const hex = (h: string) =>
  rgb(...([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]));
// Same tokens as src/styles/global.css.
const W = {
  primer: hex('#0f766e'),
  primerMuda: hex('#f0fdfa'),
  primerGaris: hex('#ccfbf1'),
  batang: hex('#14b8a6'),
  aksen: hex('#f59e0b'),
  tinta: hex('#1c1917'),
  redup: hex('#57534e'),
  garis: hex('#e7e5e4'),
  latar: hex('#fafaf9'),
  putih: rgb(1, 1, 1),
};

// A4 portrait, in points.
const LEBAR = 595.28;
const TINGGI = 841.89;
const TEPI = 40;
const ISI = LEBAR - 2 * TEPI;
const BAWAH = 56; // room for the footer

/** Report as a one-file PDF: summary boxes and the same three tables as the admin page. */
export async function pdfLaporan(l: Laporan, info: InfoLaporan) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${t.judulPdf} ${info.instansi} ${info.periode}`);
  doc.setCreator('Gilira');
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  // The standard fonts only cover WinAnsi: anything else becomes "?" instead of failing.
  const bisa = new Set(biasa.getCharacterSet());
  const aman = (s: string) =>
    [...s.normalize('NFC')].map((c) => (bisa.has(c.codePointAt(0)!) ? c : '?')).join('');

  let hal: PDFPage = doc.addPage([LEBAR, TINGGI]);
  let y = TINGGI;

  const tulis = (
    s: string,
    x: number,
    yy: number,
    o: { font?: PDFFont; ukuran?: number; warna?: ReturnType<typeof rgb>; kanan?: boolean } = {},
  ) => {
    const font = o.font ?? biasa;
    const ukuran = o.ukuran ?? 9;
    const isi = aman(s);
    const lebar = font.widthOfTextAtSize(isi, ukuran);
    hal.drawText(isi, {
      x: o.kanan ? x - lebar : x,
      y: yy,
      font,
      size: ukuran,
      color: o.warna ?? W.tinta,
    });
  };
  const kotak = (
    x: number,
    yy: number,
    w: number,
    h: number,
    warna: ReturnType<typeof rgb>,
    garis?: ReturnType<typeof rgb>,
  ) =>
    hal.drawRectangle({
      x,
      y: yy,
      width: w,
      height: h,
      color: warna,
      borderColor: garis,
      borderWidth: garis ? 0.75 : 0,
    });
  /** Words wrapped to `lebar`; returns the lines. */
  const bungkus = (s: string, lebar: number, ukuran: number) => {
    const baris: string[] = [];
    let kini = '';
    for (const kata of aman(s).split(' ')) {
      const coba = kini ? `${kini} ${kata}` : kata;
      if (biasa.widthOfTextAtSize(coba, ukuran) > lebar && kini) {
        baris.push(kini);
        kini = kata;
      } else kini = coba;
    }
    return kini ? [...baris, kini] : baris;
  };
  const pastikan = (tinggi: number) => {
    if (y - tinggi >= BAWAH) return;
    hal = doc.addPage([LEBAR, TINGGI]);
    y = TINGGI - TEPI;
  };

  // --- Header band
  const TINGGI_KEPALA = 96;
  kotak(0, TINGGI - TINGGI_KEPALA, LEBAR, TINGGI_KEPALA, W.primer);
  tulis(t.judulPdf.toUpperCase(), TEPI, TINGGI - 34, {
    ukuran: 8.5,
    warna: W.primerGaris,
    font: tebal,
  });
  tulis(info.instansi, TEPI, TINGGI - 56, { ukuran: 18, warna: W.putih, font: tebal });
  tulis(`${t.layanan}: ${info.layanan}`, TEPI, TINGGI - 76, { ukuran: 9.5, warna: W.primerGaris });
  tulis(t.periode, LEBAR - TEPI, TINGGI - 34, {
    ukuran: 8.5,
    warna: W.primerGaris,
    font: tebal,
    kanan: true,
  });
  tulis(info.periode, LEBAR - TEPI, TINGGI - 52, {
    ukuran: 10.5,
    warna: W.putih,
    font: tebal,
    kanan: true,
  });
  y = TINGGI - TINGGI_KEPALA - 24;

  // --- Summary boxes
  const persen = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
  const ringkasan: [string, string][] = [
    [t.total, String(l.total)],
    [t.rataTunggu, formatDurasi(l.rataTungguDetik)],
    [t.rataLayanan, formatDurasi(l.rataLayananDetik)],
    [t.tidakHadir, l.tidakHadir === null ? '–' : persen.format(l.tidakHadir)],
    [t.jamTersibuk, l.jamTersibuk === null ? '–' : t.jam(l.jamTersibuk)],
  ];
  const JARAK = 8;
  const lebarKotak = (ISI - JARAK * (ringkasan.length - 1)) / ringkasan.length;
  const TINGGI_KOTAK = 52;
  ringkasan.forEach(([label, nilai], i) => {
    const x = TEPI + i * (lebarKotak + JARAK);
    kotak(x, y - TINGGI_KOTAK, lebarKotak, TINGGI_KOTAK, W.primerMuda, W.primerGaris);
    tulis(nilai, x + 9, y - 24, { font: tebal, ukuran: 13 });
    tulis(label, x + 9, y - 40, { ukuran: 7.5, warna: W.redup });
  });
  y -= TINGGI_KOTAK + 14;
  for (const b of bungkus(t.definisi, ISI, 7.5)) {
    tulis(b, TEPI, y, { ukuran: 7.5, warna: W.redup });
    y -= 10;
  }
  y -= 10;

  if (l.total === 0) {
    tulis(t.kosong, TEPI, y - 10, { ukuran: 10, warna: W.redup });
  } else {
    const BARIS = 20;
    const judul = (s: string, kolom: string[] = []) => {
      pastikan(28 + BARIS * 2);
      tulis(s, TEPI, y - 12, { font: tebal, ukuran: 11 });
      y -= 22;
      // Column header strip; numbers right-aligned at the given x.
      if (kolom.length) kotak(TEPI, y - BARIS, ISI, BARIS, W.latar);
      kolom.forEach((k, i) =>
        tulis(k, i === 0 ? TEPI + 8 : posisiKolom[i]!, y - 13, {
          ukuran: 7.5,
          warna: W.redup,
          font: tebal,
          kanan: i > 0,
        }),
      );
      if (kolom.length) y -= BARIS;
    };
    const garisBawah = () =>
      hal.drawLine({
        start: { x: TEPI, y },
        end: { x: TEPI + ISI, y },
        thickness: 0.5,
        color: W.garis,
      });
    /** One row: label left, a bar in the middle, the count right. */
    const baris = (label: string, n: number, puncak: number, warna = W.batang) => {
      pastikan(BARIS);
      tulis(label, TEPI + 8, y - 13, { ukuran: 9 });
      const xBatang = TEPI + 120;
      const lebarBatang = ISI - 120 - 50;
      kotak(xBatang, y - 12, lebarBatang, 6, W.latar);
      if (n > 0) kotak(xBatang, y - 12, Math.max(2, (n / puncak) * lebarBatang), 6, warna);
      tulis(String(n), TEPI + ISI - 8, y - 13, { ukuran: 9, font: tebal, kanan: true });
      y -= BARIS;
      garisBawah();
    };
    const posisiKolom = [0, TEPI + ISI - 230, TEPI + ISI - 140, TEPI + ISI - 8];

    judul(t.perStatus);
    const puncakStatus = Math.max(1, ...STATUS_TIKET.map((s) => l.perStatus[s]));
    for (const s of STATUS_TIKET) baris(teks.status[s], l.perStatus[s], puncakStatus);
    y -= 18;

    judul(t.perJam);
    const puncakJam = Math.max(1, ...l.perJam);
    l.perJam.forEach((n, jam) => {
      if (n) baris(t.jam(jam), n, puncakJam, jam === l.jamTersibuk ? W.aksen : W.batang);
    });
    y -= 18;

    judul(t.perLoket, [t.loket, t.selesai, t.dilewati, t.rataLayanan]);
    for (const k of l.perLoket) {
      pastikan(BARIS);
      tulis(k.nama, TEPI + 8, y - 13, { ukuran: 9, font: tebal });
      tulis(String(k.selesai), posisiKolom[1]!, y - 13, { kanan: true });
      tulis(String(k.dilewati), posisiKolom[2]!, y - 13, { kanan: true });
      tulis(formatDurasi(k.rataLayananDetik), posisiKolom[3]!, y - 13, { kanan: true });
      y -= BARIS;
      garisBawah();
    }
    if (!l.perLoket.length) tulis(teks.admin.kosong, TEPI + 8, y - 13, { warna: W.redup });
  }

  // --- Footer on every page
  const halaman = doc.getPages();
  halaman.forEach((p, i) => {
    hal = p;
    hal.drawLine({
      start: { x: TEPI, y: 36 },
      end: { x: LEBAR - TEPI, y: 36 },
      thickness: 0.5,
      color: W.garis,
    });
    tulis(t.dibuatPdf(info.dibuat), TEPI, 24, { ukuran: 7.5, warna: W.redup });
    tulis(t.halaman(i + 1, halaman.length), LEBAR - TEPI, 24, {
      ukuran: 7.5,
      warna: W.redup,
      kanan: true,
    });
  });

  return doc.save();
}

import type { APIRoute } from 'astro';
import { ambilTiket, skemaAmbil } from '../../../lib/antrian/ambil.ts';
import { Ditolak } from '../../../lib/antrian/galat.ts';
import { idPengunjungBaru, pastikanPengunjung } from '../../../lib/antrian/pengunjung.ts';
import { buatPembatas } from '../../../lib/batas-laju.ts';
import { kabarkan } from '../../../lib/bus/index.ts';
import { db } from '../../../lib/db/app.ts';
import { cariInstansi } from '../../../lib/db/repo.ts';
import { ipKiosk, ipKlien, json } from '../../../lib/http.ts';
import { COOKIE_IZIN, izinSah } from '../../../lib/antrian/qr-berganti.ts';
import { teks } from '../../../lib/teks.ts';

// Anti-spam per IP (there is no identity check on visitors): a short burst limit and an
// hourly cap. A kiosk or guest Wi-Fi shared by many visitors is listed in IP_KIOSK and exempt
// (from the location limit too: such a network is on site).
const perMenit = buatPembatas(3, 60_000);
const perJam = buatPembatas(10, 3_600_000);

/** Take a ticket. */
export const POST: APIRoute = async (context) => {
  const ip = ipKlien(context);
  const kiosk = ipKiosk(ip);
  if (!kiosk) {
    if (!perMenit(ip)) {
      return json({ pesan: teks.ambil.terlaluSering }, 429, { 'Retry-After': '60' });
    }
    if (!perJam(ip)) {
      return json({ pesan: teks.ambil.batasJam }, 429, { 'Retry-After': '3600' });
    }
  }

  const isi = await context.request.json().catch(() => null);
  const masukan = skemaAmbil.safeParse(isi);
  if (!masukan.success) {
    const pesan = masukan.error.issues.find((i) => i.path[0] === 'noHp')
      ? teks.ambil.hpTidakValid
      : teks.galat.masukan;
    return json({ pesan }, 400);
  }
  const { instansi: slug, ...data } = masukan.data;
  const instansi = cariInstansi(db, slug);
  if (!instansi) return json({ pesan: teks.ambil.layananTidakAda }, 404);
  // Rotating QR required: only a browser that scanned one recently may take a number.
  if (
    instansi.wajibQr &&
    !kiosk &&
    !izinSah(context.cookies.get(COOKIE_IZIN)?.value, data.layananId)
  ) {
    return json({ pesan: teks.ambil.perluQr }, 403);
  }

  try {
    // A kiosk serves many people from one browser, so each ticket gets its own visitor id
    // (the one-active-ticket rule then cannot apply there). The cookie is just as easy to drop.
    const modeKiosk = (isi as { kiosk?: unknown }).kiosk === true;
    const tiket = ambilTiket(db, instansi, {
      ...data,
      idPengunjung: modeKiosk ? idPengunjungBaru() : pastikanPengunjung(context.cookies),
      bebasLokasi: kiosk,
    });
    kabarkan(instansi.id, 'tiket.dibuat', { tiketId: tiket.id, layananId: tiket.layananId });
    return json({ kode: tiket.kodePublik, url: `/ticket/${tiket.kodePublik}` }, 201);
  } catch (e) {
    if (!(e instanceof Ditolak)) throw e;
    const url = e.kodeTiket && `/ticket/${e.kodeTiket}`;
    return json({ pesan: e.message, url }, e.status);
  }
};

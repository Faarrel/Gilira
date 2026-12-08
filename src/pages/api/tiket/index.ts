import type { APIRoute } from 'astro';
import { ambilTiket, skemaAmbil } from '../../../lib/antrian/ambil.ts';
import { Ditolak } from '../../../lib/antrian/galat.ts';
import { kioskSah } from '../../../lib/antrian/kiosk.ts';
import { idPengunjungBaru, pastikanPengunjung } from '../../../lib/antrian/pengunjung.ts';
import { buatPembatas } from '../../../lib/batas-laju.ts';
import { kabarkan } from '../../../lib/bus/index.ts';
import { db } from '../../../lib/db/app.ts';
import { cariInstansi } from '../../../lib/db/repo.ts';
import { ipKiosk, ipKlien, json } from '../../../lib/http.ts';
import { COOKIE_IZIN, izinSah } from '../../../lib/antrian/qr-berganti.ts';
import { teks } from '../../../lib/teks.ts';

// Anti-spam per IP (there is no identity check on visitors): a short burst limit and an
// hourly cap. Exempt (and on site by definition, so also from the location and QR checks):
// a kiosk sending the token an admin created for it, and networks listed in IP_KIOSK.
const perMenit = buatPembatas(3, 60_000);
const perJam = buatPembatas(10, 3_600_000);
const BATAS_BODY = 2048;

/** Take a ticket. */
export const POST: APIRoute = async (context) => {
  const ip = ipKlien(context);
  // The form sends a few short fields: refuse anything bigger before parsing it.
  const mentah = await context.request.text().catch(() => '');
  if (mentah.length > BATAS_BODY) return json({ pesan: teks.galat.masukan }, 413);
  const isi = (() => {
    try {
      return JSON.parse(mentah) as unknown;
    } catch {
      return null;
    }
  })();
  const masukan = skemaAmbil.safeParse(isi);
  const perangkat = masukan.success
    ? kioskSah(db, (isi as { kiosk?: unknown }).kiosk, masukan.data.layananId)
    : null;
  const instansi = masukan.success ? cariInstansi(db, masukan.data.instansi) : undefined;
  const modeKiosk = !!perangkat && perangkat.instansiId === instansi?.id;
  const kiosk = modeKiosk || ipKiosk(ip);
  if (!kiosk) {
    if (!perMenit(ip)) {
      return json({ pesan: teks.ambil.terlaluSering }, 429, { 'Retry-After': '60' });
    }
    if (!perJam(ip)) {
      return json({ pesan: teks.ambil.batasJam }, 429, { 'Retry-After': '3600' });
    }
  }

  if (!masukan.success) {
    const kolom = masukan.error.issues[0]?.path[0];
    const pesan =
      kolom === 'noHp'
        ? teks.ambil.hpTidakValid
        : kolom === 'nama'
          ? teks.ambil.namaTidakValid
          : teks.galat.masukan;
    return json({ pesan }, 400);
  }
  const data = masukan.data;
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
    const tiket = ambilTiket(db, instansi, {
      ...data,
      idPengunjung: modeKiosk ? idPengunjungBaru() : pastikanPengunjung(context.cookies),
      bebasLokasi: kiosk,
    });
    // One scan, one number: the permit is spent, so the next number needs a fresh scan.
    if (instansi.wajibQr && !kiosk) context.cookies.delete(COOKIE_IZIN, { path: '/' });
    kabarkan(instansi.id, 'tiket.dibuat', { tiketId: tiket.id, layananId: tiket.layananId });
    return json({ kode: tiket.kodePublik, url: `/ticket/${tiket.kodePublik}` }, 201);
  } catch (e) {
    if (!(e instanceof Ditolak)) throw e;
    const url = e.kodeTiket && `/ticket/${e.kodeTiket}`;
    return json({ pesan: e.message, url }, e.status);
  }
};

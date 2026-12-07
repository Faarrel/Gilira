import type { APIRoute } from 'astro';
import { z } from 'zod';
import { sedangBuka } from '../../lib/antrian/ambil.ts';
import { statusTiket } from '../../lib/antrian/info.ts';
import { keadaanMonitor } from '../../lib/antrian/monitor.ts';
import { dataOperator } from '../../lib/antrian/operator.ts';
import { idPengunjung } from '../../lib/antrian/pengunjung.ts';
import { peranUntuk } from '../../lib/auth/akses.ts';
import { COOKIE_SESI, periksaSesi } from '../../lib/auth/sesi.ts';
import { bus, kanalInstansi, type EventBus } from '../../lib/bus/index.ts';
import { db } from '../../lib/db/app.ts';
import { cariInstansi, cariPerangkatMonitor } from '../../lib/db/repo.ts';
import { json } from '../../lib/http.ts';
import { aliranSse } from '../../lib/sse.ts';
import { teks } from '../../lib/teks.ts';

const skema = z.discriminatedUnion('jenis', [
  z.object({ jenis: z.literal('monitor'), token: z.string().min(1).max(200) }),
  z.object({ jenis: z.literal('tiket'), kode: z.string().min(1).max(50) }),
  z.object({ jenis: z.literal('operator') }),
  z.object({ jenis: z.literal('daftar'), instansi: z.string().min(1).max(100) }),
]);

/**
 * One SSE stream per screen. On connect it sends `snapshot`; on every bus event of the
 * instansi it recomputes this client's view and sends it under the event's name, so a
 * reconnecting client never misses state.
 */
export const GET: APIRoute = ({ url, request, cookies }) => {
  const masukan = skema.safeParse(Object.fromEntries(url.searchParams));
  if (!masukan.success) return json({ pesan: teks.galat.masukan }, 400);
  const m = masukan.data;

  let instansiId: number;
  let lihat: (e?: EventBus) => unknown;

  if (m.jenis === 'monitor') {
    const perangkat = cariPerangkatMonitor(db, m.token);
    if (!perangkat?.aktif) return json({ pesan: teks.galat.dilarang }, 404);
    instansiId = perangkat.instansiId;
    lihat = (e) => keadaanMonitor(db, m.token, e);
  } else if (m.jenis === 'tiket') {
    const pengunjung = idPengunjung(cookies);
    const awal = statusTiket(db, m.kode, pengunjung);
    if (!awal) return json({ pesan: teks.ambil.tiketTidakAda }, 404);
    instansiId = cariInstansi(db, awal.instansi)!.id;
    lihat = () => statusTiket(db, m.kode, pengunjung);
  } else if (m.jenis === 'daftar') {
    const inst = cariInstansi(db, m.instansi);
    if (!inst) return json({ pesan: teks.galat.masukan }, 404);
    instansiId = inst.id;
    // Registration pages reload when this flips (an admin opening or closing registration, or
    // switching the location limit or the rotating QR rule).
    // shortcut: a scheduled opening/closing time shows on the next event of the instansi, not
    // exactly on the minute; add a timer here if that matters.
    lihat = () => {
      const kini = cariInstansi(db, m.instansi);
      return (
        kini && {
          buka: sedangBuka(db, kini, new Date()),
          lokasi: kini.batasLokasi,
          qr: kini.wajibQr,
        }
      );
    };
  } else {
    const token = cookies.get(COOKIE_SESI)?.value;
    const pengguna = token ? periksaSesi(db, token)?.pengguna : undefined;
    if (!pengguna) return json({ pesan: teks.galat.belumMasuk }, 401);
    if (!peranUntuk('/api/operator')!.includes(pengguna.peran)) {
      return json({ pesan: teks.galat.dilarang }, 403);
    }
    const { loketId } = pengguna;
    if (!loketId || !dataOperator(db, pengguna.instansiId, loketId)) {
      return json({ pesan: teks.operator.galat.loketTidakAda }, 404);
    }
    instansiId = pengguna.instansiId;
    // Re-check the session on every event: a logout, deactivation or new counter ends the stream.
    lihat = () =>
      periksaSesi(db, token!)?.pengguna.loketId === loketId
        ? dataOperator(db, pengguna.instansiId, loketId)
        : null;
  }

  return aliranSse(request.signal, (kirim, tutup) => {
    const kirimLihat = (nama: string, id: number, e?: EventBus) => {
      const v = lihat(e);
      if (v) kirim(nama, v, id);
      else tutup(); // access revoked
    };
    kirimLihat('snapshot', bus.idTerakhir());
    return bus.subscribe(kanalInstansi(instansiId), (e) => kirimLihat(e.nama, e.id, e));
  });
};

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  max,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import type { Kueri } from './index.ts';
import {
  instansi,
  jamOperasional,
  layanan,
  logAudit,
  loket,
  loketLayanan,
  panggilan,
  pengaturanMonitor,
  perangkatMonitor,
  pengguna,
  sesi,
  STATUS_AKTIF,
  tiket,
  type JenisLayar,
  type StatusTiket,
} from './skema.ts';

// --- instansi, pengguna, sesi, audit

/**
 * The instansi the public and staff pages serve. URLs carry no instansi slug (one per
 * installation); the schema stays multi-instansi.
 * shortcut: always the first instansi; resolve by host name when one install serves several.
 */
export const instansiUtama = (q: Kueri) => q.select().from(instansi).orderBy(instansi.id).get();

export const cariInstansi = (q: Kueri, slug: string) =>
  q.select().from(instansi).where(eq(instansi.slug, slug)).get();

export const tambahInstansi = (q: Kueri, data: typeof instansi.$inferInsert) =>
  q.insert(instansi).values(data).returning().get();

export const cariPengguna = (q: Kueri, instansiId: number, username: string) =>
  q
    .select()
    .from(pengguna)
    .where(
      and(
        eq(pengguna.instansiId, instansiId),
        eq(pengguna.username, username),
        isNull(pengguna.dihapusPada),
      ),
    )
    .get();

export const tambahPengguna = (q: Kueri, data: typeof pengguna.$inferInsert) =>
  q.insert(pengguna).values(data).returning().get();

export const tambahSesi = (q: Kueri, data: typeof sesi.$inferInsert) =>
  q.insert(sesi).values(data).run();

export const cariSesi = (q: Kueri, hashIdSesi: string) =>
  q
    .select({ sesi, pengguna })
    .from(sesi)
    .innerJoin(pengguna, eq(sesi.penggunaId, pengguna.id))
    .where(eq(sesi.hashIdSesi, hashIdSesi))
    .get();

export const perpanjangSesi = (q: Kueri, id: number, kedaluwarsaPada: Date) =>
  q.update(sesi).set({ kedaluwarsaPada }).where(eq(sesi.id, id)).run();

export const hapusSesi = (q: Kueri, hashIdSesi: string) =>
  q.delete(sesi).where(eq(sesi.hashIdSesi, hashIdSesi)).run();

export const hapusSesiKedaluwarsa = (q: Kueri, kini: Date) =>
  q.delete(sesi).where(lt(sesi.kedaluwarsaPada, kini)).run();

export const catatAudit = (q: Kueri, data: typeof logAudit.$inferInsert) =>
  q.insert(logAudit).values(data).run();

// --- layanan, jam, loket

export const cariLayanan = (q: Kueri, instansiId: number, layananId: number) =>
  q
    .select()
    .from(layanan)
    .where(and(eq(layanan.instansiId, instansiId), eq(layanan.id, layananId)))
    .get();

/** A layanan by its address; deleted ones keep their row but lose the address. */
export const cariLayananSlug = (q: Kueri, instansiId: number, slug: string) =>
  q
    .select()
    .from(layanan)
    .where(
      and(eq(layanan.instansiId, instansiId), eq(layanan.slug, slug), isNull(layanan.dihapusPada)),
    )
    .get();

export const daftarLayananAktif = (q: Kueri, instansiId: number) =>
  q
    .select()
    .from(layanan)
    .where(and(eq(layanan.instansiId, instansiId), eq(layanan.aktif, true)))
    .orderBy(asc(layanan.urutanTampil), asc(layanan.id))
    .all();

export const cariJamHari = (q: Kueri, instansiId: number, hari: number) =>
  q
    .select()
    .from(jamOperasional)
    .where(and(eq(jamOperasional.instansiId, instansiId), eq(jamOperasional.hari, hari)))
    .get();

export const hitungLoketAktif = (q: Kueri, layananId: number) =>
  q
    .select({ n: count() })
    .from(loketLayanan)
    .innerJoin(loket, eq(loketLayanan.loketId, loket.id))
    .where(and(eq(loketLayanan.layananId, layananId), eq(loket.aktif, true)))
    .get()!.n;

// --- tiket

const hariIni = (layananId: number, tanggal: string) =>
  and(eq(tiket.layananId, layananId), eq(tiket.tanggalAntrian, tanggal));

export const nomorTerbesar = (q: Kueri, layananId: number, tanggal: string) =>
  q
    .select({ n: max(tiket.nomorUrut) })
    .from(tiket)
    .where(hariIni(layananId, tanggal))
    .get()?.n ?? 0;

/** Tickets issued today that count toward the daily quota (cancelled ones do not). */
export const hitungTerbit = (q: Kueri, layananId: number, tanggal: string) =>
  q
    .select({ n: count() })
    .from(tiket)
    .where(and(hariIni(layananId, tanggal), ne(tiket.status, 'dibatalkan')))
    .get()!.n;

/** Today's active ticket in this layanan held by this visitor cookie or phone number. */
export const cariTiketAktif = (
  q: Kueri,
  a: { layananId: number; tanggal: string; idPengunjung: string; noHp: string | null },
) =>
  q
    .select()
    .from(tiket)
    .where(
      and(
        hariIni(a.layananId, a.tanggal),
        inArray(tiket.status, STATUS_AKTIF),
        a.noHp
          ? or(eq(tiket.idPengunjung, a.idPengunjung), eq(tiket.noHp, a.noHp))
          : eq(tiket.idPengunjung, a.idPengunjung),
      ),
    )
    .get();

export const tambahTiket = (q: Kueri, data: typeof tiket.$inferInsert) =>
  q.insert(tiket).values(data).returning().get();

export const cariTiketPublik = (q: Kueri, kodePublik: string) =>
  q
    .select({
      tiket,
      instansi: { slug: instansi.slug, defaultDetik: instansi.waktuLayananDefaultDetik },
      layanan: { nama: layanan.nama, slug: layanan.slug },
      loket: { nama: loket.nama },
    })
    .from(tiket)
    .innerJoin(instansi, eq(tiket.instansiId, instansi.id))
    .innerJoin(layanan, eq(tiket.layananId, layanan.id))
    .leftJoin(loket, eq(tiket.loketId, loket.id))
    .where(eq(tiket.kodePublik, kodePublik))
    .get();

/** Changes status only if the ticket is still in one of `dari`; returns the row or undefined. */
export const gantiStatus = (
  q: Kueri,
  id: number,
  dari: readonly StatusTiket[],
  ke: StatusTiket,
  ubah: Partial<typeof tiket.$inferInsert> = {},
) =>
  q
    .update(tiket)
    .set({ ...ubah, status: ke })
    .where(and(eq(tiket.id, id), inArray(tiket.status, dari)))
    .returning()
    .get();

/** Waiting tickets served before `t`: higher priority first, then earlier creation. */
export const hitungDiDepan = (q: Kueri, t: typeof tiket.$inferSelect) =>
  q
    .select({ n: count() })
    .from(tiket)
    .where(
      and(
        hariIni(t.layananId, t.tanggalAntrian),
        eq(tiket.status, 'menunggu'),
        or(
          gt(tiket.prioritas, t.prioritas),
          and(eq(tiket.prioritas, t.prioritas), lt(tiket.id, t.id)),
        ),
      ),
    )
    .get()!.n;

export const hitungMenunggu = (q: Kueri, layananId: number, tanggal: string) =>
  q
    .select({ n: count() })
    .from(tiket)
    .where(and(hariIni(layananId, tanggal), eq(tiket.status, 'menunggu')))
    .get()!.n;

/** Code of the ticket most recently called in this layanan today and still at a counter. */
export const kodeSedangDipanggil = (q: Kueri, layananId: number, tanggal: string) =>
  q
    .select({ kode: tiket.kodeTampil })
    .from(tiket)
    .where(and(hariIni(layananId, tanggal), inArray(tiket.status, ['dipanggil', 'dilayani'])))
    .orderBy(desc(tiket.dipanggilPada))
    .limit(1)
    .get()?.kode ?? null;

/** Service durations in seconds of the last `n` finished tickets of a layanan. */
export const durasiTerakhir = (q: Kueri, layananId: number, n: number) =>
  q
    .select({
      detik: sql<number>`(${tiket.selesaiPada} - ${tiket.mulaiDilayaniPada}) / 1000.0`,
    })
    .from(tiket)
    .where(
      and(
        eq(tiket.layananId, layananId),
        eq(tiket.status, 'selesai'),
        isNotNull(tiket.mulaiDilayaniPada),
        isNotNull(tiket.selesaiPada),
      ),
    )
    .orderBy(desc(tiket.selesaiPada))
    .limit(n)
    .all()
    .map((r) => r.detik);

// --- operator

export const cariLoket = (q: Kueri, instansiId: number, loketId: number) =>
  q
    .select()
    .from(loket)
    .where(and(eq(loket.instansiId, instansiId), eq(loket.id, loketId)))
    .get();

export const daftarLoketAktif = (q: Kueri, instansiId: number) =>
  q
    .select({ id: loket.id, nama: loket.nama })
    .from(loket)
    .where(and(eq(loket.instansiId, instansiId), eq(loket.aktif, true)))
    .orderBy(asc(loket.nomorTampil), asc(loket.id))
    .all();

export const cariInstansiId = (q: Kueri, id: number) =>
  q.select().from(instansi).where(eq(instansi.id, id)).get();

export const cariTiket = (q: Kueri, instansiId: number, id: number) =>
  q
    .select()
    .from(tiket)
    .where(and(eq(tiket.instansiId, instansiId), eq(tiket.id, id)))
    .get();

/** Layanan served by a counter, in display order. */
export const layananLoket = (q: Kueri, loketId: number) =>
  q
    .select({ id: layanan.id, nama: layanan.nama })
    .from(loketLayanan)
    .innerJoin(layanan, eq(loketLayanan.layananId, layanan.id))
    .where(eq(loketLayanan.loketId, loketId))
    .orderBy(asc(layanan.urutanTampil), asc(layanan.id))
    .all();

export const loketMelayani = (q: Kueri, loketId: number, layananId: number) =>
  !!q
    .select({ id: loketLayanan.id })
    .from(loketLayanan)
    .where(and(eq(loketLayanan.loketId, loketId), eq(loketLayanan.layananId, layananId)))
    .get();

/** Today's ticket currently called or being served at a counter. */
export const tiketDiLoket = (q: Kueri, loketId: number, tanggal: string) =>
  q
    .select()
    .from(tiket)
    .where(
      and(
        eq(tiket.loketId, loketId),
        eq(tiket.tanggalAntrian, tanggal),
        inArray(tiket.status, ['dipanggil', 'dilayani']),
      ),
    )
    .get();

/** Today's tickets in the given statuses for every layanan the counter serves, queue order. */
export const tiketUntukLoket = (
  q: Kueri,
  loketId: number,
  tanggal: string,
  status: readonly StatusTiket[],
  batas = 500,
) =>
  q
    .select({
      id: tiket.id,
      kodeTampil: tiket.kodeTampil,
      layananId: tiket.layananId,
      layanan: layanan.nama,
      prioritas: tiket.prioritas,
      status: tiket.status,
      nama: tiket.namaPengunjung,
      dibuatPada: tiket.dibuatPada,
    })
    .from(tiket)
    .innerJoin(layanan, eq(tiket.layananId, layanan.id))
    .innerJoin(
      loketLayanan,
      and(eq(loketLayanan.layananId, tiket.layananId), eq(loketLayanan.loketId, loketId)),
    )
    .where(and(eq(tiket.tanggalAntrian, tanggal), inArray(tiket.status, status)))
    .orderBy(desc(tiket.prioritas), asc(tiket.id))
    .limit(batas)
    .all();

/** Tickets this counter finished today. */
export const hitungSelesaiLoket = (q: Kueri, loketId: number, tanggal: string) =>
  q
    .select({ n: count() })
    .from(tiket)
    .where(
      and(
        eq(tiket.loketId, loketId),
        eq(tiket.tanggalAntrian, tanggal),
        eq(tiket.status, 'selesai'),
      ),
    )
    .get()!.n;

export const tambahPanggilan = (q: Kueri, data: typeof panggilan.$inferInsert) =>
  q.insert(panggilan).values(data).run();

// --- monitor

/** A screen by token; a QR screen's token does not open a call monitor and vice versa. */
export const cariPerangkatMonitor = (q: Kueri, token: string, jenis: JenisLayar = 'panggilan') =>
  q
    .select()
    .from(perangkatMonitor)
    .where(and(eq(perangkatMonitor.token, token), eq(perangkatMonitor.jenis, jenis)))
    .get();

export const tambahPerangkatMonitor = (q: Kueri, data: typeof perangkatMonitor.$inferInsert) =>
  q.insert(perangkatMonitor).values(data).returning().get();

export const cariPengaturanMonitor = (q: Kueri, instansiId: number) =>
  q.select().from(pengaturanMonitor).where(eq(pengaturanMonitor.instansiId, instansiId)).get();

export const tambahPengaturanMonitor = (q: Kueri, data: typeof pengaturanMonitor.$inferInsert) =>
  q.insert(pengaturanMonitor).values(data).run();

// --- admin

export const ubahInstansi = (q: Kueri, id: number, data: Partial<typeof instansi.$inferInsert>) =>
  q.update(instansi).set(data).where(eq(instansi.id, id)).run();

export const semuaJam = (q: Kueri, instansiId: number) =>
  q
    .select()
    .from(jamOperasional)
    .where(eq(jamOperasional.instansiId, instansiId))
    .orderBy(jamOperasional.hari)
    .all();

export function gantiJam(
  q: Kueri,
  instansiId: number,
  jam: { hari: number; buka: string; tutup: string; libur: boolean }[],
) {
  q.delete(jamOperasional).where(eq(jamOperasional.instansiId, instansiId)).run();
  if (jam.length)
    q.insert(jamOperasional)
      .values(jam.map((j) => ({ ...j, instansiId })))
      .run();
}

export const semuaLayanan = (q: Kueri, instansiId: number) =>
  q
    .select()
    .from(layanan)
    .where(and(eq(layanan.instansiId, instansiId), isNull(layanan.dihapusPada)))
    .orderBy(asc(layanan.urutanTampil), asc(layanan.id))
    .all();

export const cariAwalan = (q: Kueri, instansiId: number, awalan: string) =>
  q
    .select({ id: layanan.id })
    .from(layanan)
    .where(
      and(
        eq(layanan.instansiId, instansiId),
        eq(layanan.awalan, awalan),
        isNull(layanan.dihapusPada),
      ),
    )
    .get();

export const tambahLayanan = (q: Kueri, data: typeof layanan.$inferInsert) =>
  q.insert(layanan).values(data).returning({ id: layanan.id }).get();

export const ubahLayanan = (
  q: Kueri,
  instansiId: number,
  id: number,
  data: Partial<typeof layanan.$inferInsert>,
) =>
  q
    .update(layanan)
    .set(data)
    .where(and(eq(layanan.instansiId, instansiId), eq(layanan.id, id), isNull(layanan.dihapusPada)))
    .returning({ id: layanan.id })
    .get();

export const semuaLoket = (q: Kueri, instansiId: number) =>
  q
    .select()
    .from(loket)
    .where(and(eq(loket.instansiId, instansiId), isNull(loket.dihapusPada)))
    .orderBy(asc(loket.nomorTampil), asc(loket.id))
    .all();

export const tambahLoket = (q: Kueri, data: typeof loket.$inferInsert) =>
  q.insert(loket).values(data).returning({ id: loket.id }).get();

export const ubahLoket = (
  q: Kueri,
  instansiId: number,
  id: number,
  data: Partial<typeof loket.$inferInsert>,
) =>
  q
    .update(loket)
    .set(data)
    .where(and(eq(loket.instansiId, instansiId), eq(loket.id, id), isNull(loket.dihapusPada)))
    .returning({ id: loket.id })
    .get();

/** Every loket-layanan link of an instansi. */
export const semuaRelasiLoket = (q: Kueri, instansiId: number) =>
  q
    .select({ loketId: loketLayanan.loketId, layananId: loketLayanan.layananId })
    .from(loketLayanan)
    .innerJoin(loket, eq(loketLayanan.loketId, loket.id))
    .where(eq(loket.instansiId, instansiId))
    .all();

export function aturLayananLoket(q: Kueri, loketId: number, layananIds: number[]) {
  q.delete(loketLayanan).where(eq(loketLayanan.loketId, loketId)).run();
  if (layananIds.length) {
    q.insert(loketLayanan)
      .values(layananIds.map((layananId) => ({ loketId, layananId })))
      .run();
  }
}

export const semuaPengguna = (q: Kueri, instansiId: number) =>
  q
    .select({
      id: pengguna.id,
      nama: pengguna.nama,
      username: pengguna.username,
      peran: pengguna.peran,
      loketId: pengguna.loketId,
      aktif: pengguna.aktif,
    })
    .from(pengguna)
    .where(and(eq(pengguna.instansiId, instansiId), isNull(pengguna.dihapusPada)))
    .orderBy(asc(pengguna.nama))
    .all();

export const ubahPengguna = (
  q: Kueri,
  instansiId: number,
  id: number,
  data: Partial<typeof pengguna.$inferInsert>,
) =>
  q
    .update(pengguna)
    .set(data)
    .where(
      and(eq(pengguna.instansiId, instansiId), eq(pengguna.id, id), isNull(pengguna.dihapusPada)),
    )
    .returning({ id: pengguna.id })
    .get();

export const hapusSesiPengguna = (q: Kueri, penggunaId: number) =>
  q.delete(sesi).where(eq(sesi.penggunaId, penggunaId)).run();

export const semuaPerangkatMonitor = (
  q: Kueri,
  instansiId: number,
  jenis: JenisLayar = 'panggilan',
) =>
  q
    .select()
    .from(perangkatMonitor)
    .where(and(eq(perangkatMonitor.instansiId, instansiId), eq(perangkatMonitor.jenis, jenis)))
    .orderBy(desc(perangkatMonitor.aktif), asc(perangkatMonitor.id))
    .all();

export const ubahPerangkatMonitor = (
  q: Kueri,
  instansiId: number,
  id: number,
  data: Partial<typeof perangkatMonitor.$inferInsert>,
) =>
  q
    .update(perangkatMonitor)
    .set(data)
    .where(and(eq(perangkatMonitor.instansiId, instansiId), eq(perangkatMonitor.id, id)))
    .returning({ id: perangkatMonitor.id })
    .get();

export const simpanPengaturanMonitor = (
  q: Kueri,
  instansiId: number,
  data: Omit<typeof pengaturanMonitor.$inferInsert, 'instansiId'>,
) =>
  q
    .insert(pengaturanMonitor)
    .values({ ...data, instansiId })
    .onConflictDoUpdate({ target: pengaturanMonitor.instansiId, set: data })
    .run();

export const logAuditTerbaru = (q: Kueri, instansiId: number, n: number) =>
  q
    .select({
      id: logAudit.id,
      dibuatPada: logAudit.dibuatPada,
      aksi: logAudit.aksi,
      detail: logAudit.detail,
      pengguna: pengguna.nama,
    })
    .from(logAudit)
    .leftJoin(pengguna, eq(logAudit.penggunaId, pengguna.id))
    .where(eq(logAudit.instansiId, instansiId))
    .orderBy(desc(logAudit.id))
    .limit(n)
    .all();

// --- laporan

/** Tickets queued between two dates (inclusive), with the time of their first call. */
export const tiketLaporan = (
  q: Kueri,
  instansiId: number,
  dari: string,
  sampai: string,
  layananId: number | null,
) =>
  q
    .select({
      id: tiket.id,
      tanggal: tiket.tanggalAntrian,
      kodeTampil: tiket.kodeTampil,
      layanan: layanan.nama,
      status: tiket.status,
      prioritas: tiket.prioritas,
      loket: loket.nama,
      dibuatPada: tiket.dibuatPada,
      // A recall overwrites tiket.dipanggil_pada; the wait ends at the first call.
      dipanggilPertama: sql<
        number | null
      >`(select min(${panggilan.dipanggilPada}) from ${panggilan} where ${panggilan.tiketId} = ${tiket.id})`,
      mulaiDilayaniPada: tiket.mulaiDilayaniPada,
      selesaiPada: tiket.selesaiPada,
      jumlahDipanggil: tiket.jumlahDipanggil,
    })
    .from(tiket)
    .innerJoin(layanan, eq(tiket.layananId, layanan.id))
    .leftJoin(loket, eq(tiket.loketId, loket.id))
    .where(
      and(
        eq(tiket.instansiId, instansiId),
        gte(tiket.tanggalAntrian, dari),
        lte(tiket.tanggalAntrian, sampai),
        layananId ? eq(tiket.layananId, layananId) : undefined,
      ),
    )
    .orderBy(asc(tiket.id))
    .all();

/** Today's most recent calls, one row per ticket (a recall moves it back to the top). */
export function panggilanTerakhir(
  q: Kueri,
  instansiId: number,
  tanggal: string,
  loketIds: number[],
  n: number,
) {
  const terbaru = q
    .select({ idTerakhir: max(panggilan.id).as('id_terakhir') })
    .from(panggilan)
    .innerJoin(tiket, eq(panggilan.tiketId, tiket.id))
    .where(
      and(
        eq(tiket.instansiId, instansiId),
        eq(tiket.tanggalAntrian, tanggal),
        inArray(panggilan.loketId, loketIds),
      ),
    )
    .groupBy(panggilan.tiketId)
    .as('terbaru');
  return q
    .select({
      id: panggilan.id,
      kodeTampil: tiket.kodeTampil,
      layanan: layanan.nama,
      loketId: loket.id,
      loket: loket.nama,
      nomorLoket: loket.nomorTampil,
    })
    .from(terbaru)
    .innerJoin(panggilan, eq(panggilan.id, terbaru.idTerakhir))
    .innerJoin(tiket, eq(panggilan.tiketId, tiket.id))
    .innerJoin(layanan, eq(tiket.layananId, layanan.id))
    .innerJoin(loket, eq(panggilan.loketId, loket.id))
    .orderBy(desc(panggilan.id))
    .limit(n)
    .all();
}

/** Tickets still in play today for a layanan or at a loket: these block a delete. */
export const hitungTiketAktif = (
  q: Kueri,
  milik: { layananId: number } | { loketId: number },
  tanggal: string,
) =>
  q
    .select({ n: count() })
    .from(tiket)
    .where(
      and(
        'layananId' in milik
          ? eq(tiket.layananId, milik.layananId)
          : eq(tiket.loketId, milik.loketId),
        eq(tiket.tanggalAntrian, tanggal),
        inArray(tiket.status, STATUS_AKTIF),
      ),
    )
    .get()!.n;

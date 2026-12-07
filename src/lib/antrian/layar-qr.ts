import { renderSVG } from 'uqr';
import type { Kueri } from '../db/index.ts';
import * as repo from '../db/repo.ts';
import { sedangBuka } from './ambil.ts';
import { sisaJendelaMs, tokenQr } from './qr-berganti.ts';

/** More codes on one screen would be too small to scan from a step away. */
export const MAKS_QR_LAYAR = 4;

/**
 * What one QR screen shows now, or null when its token is unknown or revoked. A layanan that
 * is not taking numbers shows no code at all, so nobody scans into a closed form.
 * `dasar` is the public origin the codes point to.
 */
export function keadaanLayarQr(q: Kueri, token: string, dasar: string, kini = new Date()) {
  const layar = repo.cariPerangkatMonitor(q, token, 'qr');
  if (!layar?.aktif) return null;
  const inst = repo.cariInstansiId(q, layar.instansiId)!;
  const buka = sedangBuka(q, inst, kini);
  const semua = new Map(repo.semuaLayanan(q, inst.id).map((l) => [l.id, l]));
  const layanan = layar.layananDitampilkan
    .flatMap((id) => semua.get(id) ?? [])
    .slice(0, MAKS_QR_LAYAR)
    .map((l) => {
      const aktif = buka && l.aktif;
      const url = `${dasar}/${l.slug}?t=${tokenQr(l.id, kini.getTime())}`;
      return { id: l.id, nama: l.nama, awalan: l.awalan, svg: aktif ? renderSVG(url) : null };
    });
  return {
    instansi: { nama: inst.nama, logoUrl: inst.logoUrl, zonaWaktu: inst.zonaWaktu },
    layanan,
    sisaMs: sisaJendelaMs(kini.getTime()),
  };
}

export type KeadaanLayarQr = NonNullable<ReturnType<typeof keadaanLayarQr>>;

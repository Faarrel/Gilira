// Browser only.
import { sambungAliran } from './sse-klien.ts';

/**
 * Registration pages: reload as soon as registration opens or closes or the location limit is
 * switched, so the form always matches what the server accepts. Reads `data-slug`,
 * `data-buka`, `data-lokasi` and `data-qr` from `el`.
 */
export function pantauPendaftaran(el: HTMLElement | null) {
  if (!el) return;
  sambungAliran(
    `/api/stream?jenis=daftar&instansi=${encodeURIComponent(el.dataset.slug!)}`,
    (_nama, data) => {
      const d = data as { buka: boolean; lokasi: boolean; qr: boolean };
      if (
        String(d.buka) !== el.dataset.buka ||
        String(d.lokasi) !== el.dataset.lokasi ||
        String(d.qr) !== el.dataset.qr
      ) {
        location.reload();
      }
    },
  );
}

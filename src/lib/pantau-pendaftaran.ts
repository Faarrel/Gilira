// Browser only.
import { sambungAliran } from './sse-klien.ts';

/**
 * Registration pages: reload as soon as registration opens or closes, so the cards and the
 * form always match what the server accepts. Reads `data-slug` and `data-buka` from `el`.
 */
export function pantauPendaftaran(el: HTMLElement | null) {
  if (!el) return;
  const buka = el.dataset.buka === 'true';
  sambungAliran(
    `/api/stream?jenis=daftar&instansi=${encodeURIComponent(el.dataset.slug!)}`,
    (_nama, data) => {
      if ((data as { buka: boolean }).buka !== buka) location.reload();
    },
  );
}

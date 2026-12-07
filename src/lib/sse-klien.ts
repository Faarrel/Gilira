// Browser only.
import { NAMA_EVENT } from './bus/nama.ts';

const JEDA_AWAL_MS = 1000;
const JEDA_MAKS_MS = 30_000;

/**
 * Keeps an EventSource open. Every message (the `snapshot` on connect and each named event)
 * carries this client's full view, so `terima` just renders it. On any error the source is
 * closed and reopened with exponential backoff; `status` reports whether it is connected.
 */
export function sambungAliran(
  url: string,
  terima: (nama: string, data: unknown) => void,
  status: (terhubung: boolean) => void = () => {},
) {
  let es: EventSource | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let jeda = JEDA_AWAL_MS;
  let berhenti = false;

  const buka = () => {
    if (berhenti) return;
    es = new EventSource(url);
    es.onopen = () => {
      jeda = JEDA_AWAL_MS;
      status(true);
    };
    es.onerror = () => {
      es?.close();
      status(false);
      timer = setTimeout(buka, jeda);
      jeda = Math.min(jeda * 2, JEDA_MAKS_MS);
    };
    for (const nama of ['snapshot', ...NAMA_EVENT]) {
      es.addEventListener(nama, (e) => terima(nama, JSON.parse((e as MessageEvent).data)));
    }
  };
  buka();

  return () => {
    berhenti = true;
    clearTimeout(timer);
    es?.close();
  };
}

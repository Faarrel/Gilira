// The demo state in the browser: saved in localStorage and shared live with other tabs (the
// monitor tab) through BroadcastChannel. A Svelte store: components read it with $toko.
import { keadaanAwal, type Keadaan } from './simulasi.ts';

const KUNCI = 'gilira-demo-v1';
type Pendengar = (k: Keadaan) => void;

function baca(): Keadaan {
  try {
    const k = JSON.parse(localStorage.getItem(KUNCI) ?? 'null') as Keadaan | null;
    if (k?.versi === 1) return k;
  } catch {
    // Unreadable or blocked storage: start fresh.
  }
  return keadaanAwal(Date.now());
}

function buatToko() {
  let keadaan = baca();
  const pendengar = new Set<Pendengar>();
  const saluran = 'BroadcastChannel' in globalThis ? new BroadcastChannel(KUNCI) : null;
  const kabari = () => pendengar.forEach((f) => f(keadaan));

  saluran?.addEventListener('message', (e: MessageEvent<Keadaan>) => {
    keadaan = e.data;
    kabari();
  });

  function simpan(baru: Keadaan) {
    keadaan = baru;
    try {
      localStorage.setItem(KUNCI, JSON.stringify(baru));
    } catch {
      // Private mode or full storage: the demo still works in this tab.
    }
    saluran?.postMessage(baru);
    kabari();
  }

  return {
    subscribe(f: Pendengar) {
      pendengar.add(f);
      f(keadaan);
      return () => pendengar.delete(f);
    },
    /** Applies a change; errors (Ditolak) reach the caller and leave the state as it was. */
    ubah(f: (k: Keadaan, kini: number) => Keadaan) {
      simpan(f(keadaan, Date.now()));
    },
    reset() {
      simpan(keadaanAwal(Date.now()));
    },
  };
}

export const toko = buatToko();

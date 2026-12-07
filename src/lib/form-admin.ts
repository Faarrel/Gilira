// Browser side of the admin pages: every <form data-aksi> posts its fields as JSON to /api/admin.
// Field names: `a.b` nests, a numeric part makes an array (`jam.0.buka`), `x[]` collects values.
// Modals: a [data-buka="id"] button opens <dialog id>, a [data-tutup] button closes its dialog.
// Forms on the page itself keep Save disabled until something changes, and warn before leaving
// with unsaved changes. A form[data-otomatis] (a single switch) saves as soon as it changes.

const KUNCI_PESAN = 'gilira_admin_pesan';

type Obj = Record<string, unknown>;

function taruh(akar: Obj, jalur: string[], nilai: unknown) {
  let o: Obj = akar;
  jalur.forEach((k, i) => {
    if (i === jalur.length - 1) {
      o[k] = nilai;
      return;
    }
    o[k] ??= /^\d+$/.test(jalur[i + 1]!) ? [] : {};
    o = o[k] as Obj;
  });
}

export function isiForm(aksi: string, fd: FormData): Obj {
  const data: Obj = { aksi };
  for (const [nama, nilai] of fd) {
    if (typeof nilai !== 'string') continue;
    if (nama.endsWith('[]')) {
      const k = nama.slice(0, -2);
      ((data[k] ??= []) as string[]).push(nilai);
    } else {
      taruh(data, nama.split('.'), nilai);
    }
  }
  return data;
}

const kirimForm = (form: HTMLFormElement) =>
  form.querySelector<HTMLButtonElement>('button:not([type]), button[type="submit"]');

function bukaDialog(id: string) {
  const dialog = document.getElementById(id) as HTMLDialogElement | null;
  if (!dialog) return;
  for (const form of dialog.querySelectorAll('form')) {
    form.reset();
    const pesan = form.querySelector('[data-pesan]');
    if (pesan) pesan.textContent = '';
    const tombol = kirimForm(form);
    if (tombol) tombol.disabled = !form.checkValidity();
  }
  dialog.showModal();
}

// A toast, not a modal: the admin sees the result without an extra click to dismiss it.
function tampilkanSukses(pesan: string, tambah?: string) {
  const toast = document.querySelector<HTMLElement>('#toast')!;
  toast.querySelector('#pesan-sukses')!.textContent = pesan;
  const lagi = toast.querySelector<HTMLButtonElement>('#tambah-lagi')!;
  lagi.hidden = !tambah || !document.getElementById(tambah);
  const tutup = () => (toast.hidden = true);
  lagi.onclick = () => {
    tutup();
    bukaDialog(tambah!);
  };
  toast.querySelector<HTMLButtonElement>('[data-tutup-toast]')!.onclick = tutup;
  toast.hidden = false;
  setTimeout(tutup, lagi.hidden ? 5000 : 10_000);
}

const isiSekarang = (form: HTMLFormElement) => JSON.stringify([...new FormData(form)]);

export function pasangFormAdmin(gagal: string) {
  // Message saved before the reload that followed a successful save.
  const tersimpan = sessionStorage.getItem(KUNCI_PESAN);
  if (tersimpan) {
    sessionStorage.removeItem(KUNCI_PESAN);
    const { pesan, tambah, gulir } = JSON.parse(tersimpan) as {
      pesan: string;
      tambah?: string;
      gulir?: number;
    };
    // Back where the admin was, not at the top of the page.
    if (gulir) scrollTo(0, gulir);
    tampilkanSukses(pesan, tambah);
  }
  const berubah = new Set<HTMLFormElement>();
  addEventListener('beforeunload', (e) => {
    if (berubah.size) e.preventDefault();
  });

  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    const buka = el?.closest<HTMLElement>('[data-buka]');
    if (buka) bukaDialog(buka.dataset.buka!);
    if (el?.closest('[data-tutup]')) el.closest('dialog')?.close();
  });

  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-aksi]')) {
    const tombol = kirimForm(form);
    const pesan = form.querySelector('[data-pesan]');
    const diHalaman = !form.closest('dialog') && form.dataset.otomatis === undefined;
    const awal = isiSekarang(form);
    // Save stays disabled until every required field is filled (design.md §6) and, on the page
    // itself, until something actually changed.
    const periksa = () => {
      const beda = diHalaman && isiSekarang(form) !== awal;
      if (beda) berubah.add(form);
      else berubah.delete(form);
      if (tombol) tombol.disabled = !form.checkValidity() || (diHalaman && !beda);
    };
    form.addEventListener('input', periksa);
    form.addEventListener('change', periksa);
    periksa();

    if (form.dataset.otomatis !== undefined) {
      form.addEventListener('change', (e) => {
        const saklar = e.target as HTMLInputElement;
        form.addEventListener(
          'gagal',
          () => {
            saklar.checked = !saklar.checked; // not saved: show the state that still holds
            saklar.disabled = false;
          },
          { once: true },
        );
        form.requestSubmit(); // the submit handler reads the fields synchronously, before…
        saklar.disabled = true; // …this, which would drop the switch from FormData
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.dataset.konfirmasi && !confirm(form.dataset.konfirmasi)) return;
      tombol?.setAttribute('disabled', '');
      if (pesan) pesan.textContent = '';
      const isi = isiForm(form.dataset.aksi!, new FormData(form));
      try {
        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(isi),
        });
        const hasil = (await res.json()) as { pesan: string };
        if (res.ok) {
          const tambah = form.closest<HTMLElement>('dialog[data-tambah]')?.id;
          sessionStorage.setItem(
            KUNCI_PESAN,
            JSON.stringify({ pesan: hasil.pesan, tambah, gulir: scrollY }),
          );
          berubah.clear();
          location.reload(); // lists and links come from the server
          return;
        }
        if (pesan) pesan.textContent = hasil.pesan;
      } catch {
        if (pesan) pesan.textContent = gagal;
      }
      form.dispatchEvent(new Event('gagal'));
      periksa();
    });
  }
}

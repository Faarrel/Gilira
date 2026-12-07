// Browser side of the admin pages: every <form data-aksi> posts its fields as JSON to /api/admin.
// Field names: `a.b` nests, a numeric part makes an array (`jam.0.buka`), `x[]` collects values.
// Modals: a [data-buka="id"] button opens <dialog id>, a [data-tutup] button closes its dialog.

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

function tampilkanSukses(pesan: string, tambah?: string) {
  const dialog = document.querySelector<HTMLDialogElement>('#dialog-sukses')!;
  dialog.querySelector('#pesan-sukses')!.textContent = pesan;
  const lagi = dialog.querySelector<HTMLButtonElement>('#tambah-lagi')!;
  lagi.hidden = !tambah || !document.getElementById(tambah);
  lagi.onclick = () => {
    dialog.close();
    bukaDialog(tambah!);
  };
  dialog.showModal();
}

export function pasangFormAdmin(gagal: string) {
  // Message saved before the reload that followed a successful save.
  const tersimpan = sessionStorage.getItem(KUNCI_PESAN);
  if (tersimpan) {
    sessionStorage.removeItem(KUNCI_PESAN);
    const { pesan, tambah } = JSON.parse(tersimpan) as { pesan: string; tambah?: string };
    tampilkanSukses(pesan, tambah);
  }

  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    const buka = el?.closest<HTMLElement>('[data-buka]');
    if (buka) bukaDialog(buka.dataset.buka!);
    if (el?.closest('[data-tutup]')) el.closest('dialog')?.close();
  });

  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-aksi]')) {
    const tombol = kirimForm(form);
    const pesan = form.querySelector('[data-pesan]');
    // Save stays disabled until every required field is filled (design.md §6).
    const periksa = () => tombol && (tombol.disabled = !form.checkValidity());
    form.addEventListener('input', periksa);
    periksa();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.dataset.konfirmasi && !confirm(form.dataset.konfirmasi)) return;
      tombol?.setAttribute('disabled', '');
      if (pesan) pesan.textContent = '';
      try {
        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(isiForm(form.dataset.aksi!, new FormData(form))),
        });
        const hasil = (await res.json()) as { pesan: string };
        if (res.ok) {
          const tambah = form.closest<HTMLElement>('dialog[data-tambah]')?.id;
          sessionStorage.setItem(KUNCI_PESAN, JSON.stringify({ pesan: hasil.pesan, tambah }));
          location.reload(); // lists and links come from the server
          return;
        }
        if (pesan) pesan.textContent = hasil.pesan;
      } catch {
        if (pesan) pesan.textContent = gagal;
      }
      tombol?.removeAttribute('disabled');
    });
  }
}

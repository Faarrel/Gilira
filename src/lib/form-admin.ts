// Browser side of the admin pages: every <form data-aksi> posts its fields as JSON to /api/admin.
// Field names: `a.b` nests, a numeric part makes an array (`jam.0.buka`), `x[]` collects values.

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

function tampilkan(el: Element | null, pesan: string, baik: boolean) {
  if (!el) return;
  el.textContent = pesan;
  el.className = baik ? 'text-green-800' : 'text-red-700';
}

export function pasangFormAdmin(gagal: string) {
  // Message saved before the reload that followed a successful save.
  const tersimpan = sessionStorage.getItem(KUNCI_PESAN);
  if (tersimpan) {
    sessionStorage.removeItem(KUNCI_PESAN);
    tampilkan(document.querySelector('#pesan-admin'), tersimpan, true);
  }

  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-aksi]')) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.dataset.konfirmasi && !confirm(form.dataset.konfirmasi)) return;
      const tombol = form.querySelector('button');
      const pesan = form.querySelector('[data-pesan]');
      tombol?.setAttribute('disabled', '');
      try {
        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(isiForm(form.dataset.aksi!, new FormData(form))),
        });
        const hasil = (await res.json()) as { pesan: string };
        if (res.ok) {
          sessionStorage.setItem(KUNCI_PESAN, hasil.pesan);
          location.reload(); // lists and links come from the server
          return;
        }
        tampilkan(pesan, hasil.pesan, false);
      } catch {
        tampilkan(pesan, gagal, false);
      }
      tombol?.removeAttribute('disabled');
    });
  }
}

// Tailwind classes shared by the admin pages.
export const g = {
  kartu: 'rounded-lg border border-slate-300 p-4',
  // flex hides the native marker, so draw one.
  ringkas:
    "flex min-h-11 cursor-pointer items-center gap-3 font-semibold after:ml-auto after:content-['▾'] [[open]>&]:after:content-['▴']",
  form: 'mt-3 grid gap-3 sm:grid-cols-2',
  label: 'block',
  kolom: 'mt-1 block min-h-11 w-full rounded border border-slate-400 px-3',
  centang: 'flex min-h-11 items-center gap-3',
  kotak: 'size-5 accent-(--warna)',
  tombol:
    'min-h-11 rounded bg-(--warna) px-4 font-semibold text-(--warna-teks) disabled:opacity-50',
  tombolBahaya: 'min-h-11 rounded border-2 border-red-700 px-4 font-semibold text-red-800',
  lencana: 'rounded bg-slate-200 px-2 py-0.5 text-sm font-normal text-slate-800',
  pesan: 'sm:col-span-2',
  judulBagian: 'mb-3 mt-8 text-xl font-bold',
} as const;

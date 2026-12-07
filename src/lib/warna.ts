const HEX = /^#[0-9a-f]{6}$/i;

/** Default primary-600 from design.md §3.1. */
export const WARNA_BAWAAN = '#0f766e';

/** The instansi colour if it is a plain #rrggbb, else the default. Keeps CSS injection out. */
export const warnaAman = (warna: string | null | undefined, cadangan = WARNA_BAWAAN) =>
  warna && HEX.test(warna) ? warna : cadangan;

const luminans = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** WCAG contrast ratio between two #rrggbb colours. */
export function kontras(a: string, b: string) {
  const [x, y] = [luminans(a), luminans(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** White or black, whichever contrasts more with `latar`: always at least 4.5:1 (WCAG AA). */
export const warnaTeks = (latar: string) =>
  kontras(latar, '#ffffff') >= kontras(latar, '#000000') ? '#ffffff' : '#000000';

/** Darkens `hex` step by step until white text on it reaches 4.5:1 (design.md §3.6). */
export function versiGelap(hex: string) {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const keHex = () => '#' + [r, g, b].map((c) => c!.toString(16).padStart(2, '0')).join('');
  while (kontras(keHex(), '#ffffff') < 4.5) [r, g, b] = [r, g, b].map((c) => Math.floor(c! * 0.92));
  return keHex();
}

/**
 * CSS custom properties for an instansi colour. The default teal keeps the exact tokens from
 * global.css; another colour derives its tints and shades with color-mix (design.md §3.6).
 */
export function tokenWarna(warna: string): [string, string][] {
  const w = warnaAman(warna);
  const teks: [string, string] = ['--on-primary', warnaTeks(w)];
  if (w.toLowerCase() === WARNA_BAWAAN) return [teks];
  const campur = (persen: number, dengan: string) =>
    `color-mix(in srgb, ${w} ${persen}%, ${dengan})`;
  return [
    ['--primary-50', campur(6, 'white')],
    ['--primary-100', campur(20, 'white')],
    ['--primary-500', campur(75, 'white')],
    ['--primary-600', w],
    ['--primary-700', campur(80, 'black')],
    ['--primary-900', campur(60, 'black')],
    teks,
  ];
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The instansi colour if it is a plain #rrggbb, else the default. Keeps CSS injection out. */
export const warnaAman = (warna: string | null | undefined, cadangan = '#1d4ed8') =>
  warna && HEX.test(warna) ? warna : cadangan;

const luminans = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** White or black, whichever contrasts more with `latar`: always at least 4.5:1 (WCAG AA). */
export function warnaTeks(latar: string) {
  const l = luminans(latar);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#000000';
}

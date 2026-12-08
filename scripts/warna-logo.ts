// Recolours public/logo/Gilira.png (navy + blue artwork) into the site's aubergine palette (design.md §8).
// Run: node scripts/warna-logo.ts. Writes gilira.webp (light backgrounds), gilira-terang.webp
// (dark cards) and favicon.png.
import sharp from 'sharp';

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const lum = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;
const campur = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Rgb;

// Luminance of the source's navy people, blue ticket and white check mark.
const SUMBER = [lum([2, 33, 99]), lum([6, 100, 250]), lum([243, 245, 250])] as const;

/** Maps each pixel along navy -> blue -> white onto three new colours, keeping alpha. */
async function warnai(tujuan: [Rgb, Rgb, Rgb]) {
  const { data, info } = await sharp('public/logo/Gilira.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const l = lum([data[i]!, data[i + 1]!, data[i + 2]!]);
    const c =
      l <= SUMBER[0]
        ? tujuan[0]
        : l <= SUMBER[1]
          ? campur(tujuan[0], tujuan[1], (l - SUMBER[0]) / (SUMBER[1] - SUMBER[0]))
          : campur(tujuan[1], tujuan[2], Math.min(1, (l - SUMBER[1]) / (SUMBER[2] - SUMBER[1])));
    data.set(c.map(Math.round), i);
  }
  return sharp(data, { raw: info }).trim().png();
}

const kosong = { r: 0, g: 0, b: 0, alpha: 0 };
const terang = await (await warnai([hex('#461735'), hex('#a8437f'), hex('#ffffff')])).toBuffer();
const gelap = await (await warnai([hex('#ffffff'), hex('#d99cc6'), hex('#5a1e44')])).toBuffer();
const kotak = (n: number) => ({ width: n, height: n, fit: 'contain' as const, background: kosong });

await sharp(terang).resize(kotak(256)).webp({ quality: 90 }).toFile('public/logo/gilira.webp');
await sharp(gelap)
  .resize(kotak(128))
  .webp({ quality: 90 })
  .toFile('public/logo/gilira-terang.webp');
await sharp(terang).resize(kotak(64)).png().toFile('public/favicon.png');
console.log('Logo selesai.');

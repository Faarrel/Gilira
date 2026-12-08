import { teks } from '../teks.ts';

// Keep in sync with public/sw.js, which caches the same files.
export const DASAR_KLIP = '/audio/id';
export const SEMUA_KLIP = [
  'nomor-antrian',
  'silakan-menuju',
  'loket',
  ...[...'abcdefghijklmnopqrstuvwxyz'].map((h) => `huruf-${h}`),
  ...[...'0123456789'].map((a) => `angka-${a}`),
];
/** Chime played before every call. Optional: without it the call starts with the words. */
export const KLIP_INTRO = `${DASAR_KLIP}/intro-antrian.wav`;
const JEDA_DETIK = 0.05;
const BATAS_UCAP_MS = 20_000;

/** Clip names for one call. Code and counter are read character by character. */
export function urutanKlip(kode: string, loket: number | string): string[] {
  const eja = (s: string) =>
    [...s.toLowerCase()]
      .filter((c) => /[a-z0-9]/.test(c))
      .map((c) => (/\d/.test(c) ? `angka-${c}` : `huruf-${c}`));
  return ['nomor-antrian', ...eja(kode), 'silakan-menuju', 'loket', ...eja(String(loket))];
}

/** The same sentence as text, for speechSynthesis. */
export function ucapan(klip: string[]): string {
  const s = teks.suara;
  return klip
    .map((k) =>
      k.startsWith('angka-')
        ? s.angka[Number(k.slice(6))]
        : k.startsWith('huruf-')
          ? k.slice(6).toUpperCase()
          : s[k as 'loket'],
    )
    .join(', ');
}

/** Runs tasks one after another; a failed task does not stop the ones after it. */
export function antrianPutar() {
  let ekor = Promise.resolve();
  return (tugas: () => Promise<void>) =>
    (ekor = ekor.then(tugas).catch((e) => console.warn('Gagal memutar panggilan', e)));
}

/**
 * Plays the intro chime, then "nomor antrian A, nol, satu, dua, silakan menuju loket tiga"
 * from local clips.
 * Create it on page load (clips start loading), call `buka()`, then `panggil`. Calls are skipped
 * while the browser keeps the sound locked (no tap yet and no autoplay permission).
 */
export function buatAudioCaller() {
  const ctx = new AudioContext();
  const buffer = new Map<string, AudioBuffer>();
  const antri = antrianPutar();
  let intro: AudioBuffer | undefined;

  /** Decoded clip, or undefined if missing, unreadable, or a silent placeholder. */
  async function muatKlip(url: string) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const b = await ctx.decodeAudioData(await res.arrayBuffer());
      if (b.getChannelData(0).some((x) => x !== 0)) return b;
    } catch {
      // Unreadable clip: treated as missing.
    }
  }

  const muat = Promise.all([
    muatKlip(KLIP_INTRO).then((b) => (intro = b)),
    ...SEMUA_KLIP.map(async (nama) => {
      const b = await muatKlip(`${DASAR_KLIP}/${nama}.mp3`);
      if (b) buffer.set(nama, b);
    }),
  ]).then(() => {
    const hilang = SEMUA_KLIP.filter((n) => !buffer.has(n));
    if (hilang.length) console.warn('Klip suara hilang atau senyap:', hilang.join(', '));
  });

  async function putarKlip(daftar: AudioBuffer[]) {
    let t = ctx.currentTime + JEDA_DETIK;
    for (const b of daftar) {
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(ctx.destination);
      src.start(t);
      t += b.duration + JEDA_DETIK;
    }
    // A timer, not onended: it fires even if the context gets suspended.
    await new Promise((r) => setTimeout(r, (t - ctx.currentTime) * 1000));
  }

  function ucapkan(kalimat: string) {
    const ss = globalThis.speechSynthesis;
    const suara = ss
      ?.getVoices()
      .find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('id'));
    if (!suara) {
      console.warn('Suara bahasa Indonesia tidak tersedia; panggilan hanya tampil di layar.');
      return Promise.resolve();
    }
    return new Promise<void>((selesai) => {
      const u = new SpeechSynthesisUtterance(kalimat);
      u.voice = suara;
      u.lang = suara.lang;
      u.onend = u.onerror = () => selesai();
      setTimeout(selesai, BATAS_UCAP_MS); // some engines never fire onend
      ss.speak(u);
    });
  }

  return {
    /** Unlocks sound. Browsers allow it only after a tap, unless autoplay is permitted. */
    buka() {
      void ctx.resume().catch(() => {});
    },
    /** Runs `fn(on)` now and whenever the sound gets unlocked or locked. */
    pantau(fn: (on: boolean) => void) {
      const lapor = () => fn(ctx.state === 'running');
      ctx.addEventListener('statechange', lapor);
      lapor();
    },
    /** Queues one announcement; resolves when it has finished playing. */
    panggil({ kode, loket }: { kode: string; loket: number | string }) {
      if (ctx.state !== 'running') return Promise.resolve();
      return antri(async () => {
        await muat;
        const klip = urutanKlip(kode, loket);
        const daftar = klip.map((k) => buffer.get(k));
        const awal = intro ? [intro] : [];
        if (daftar.every((b) => b !== undefined)) return putarKlip([...awal, ...daftar]);
        // Missing words: the chime still plays, then the browser voice reads the sentence.
        await putarKlip(awal);
        await ucapkan(ucapan(klip));
      });
    },
  };
}

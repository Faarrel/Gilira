/* global self, caches, fetch, URL */
// Keeps the monitor's call clips available when the network drops.
// Clips are served from the cache and refreshed in the background, so a re-recorded clip
// takes effect on the next load.
const CACHE = 'gilira-audio-v3'; // bump when clips change, so monitors drop old copies
const DASAR = '/audio/id/';
// Keep in sync with SEMUA_KLIP in src/lib/audio/audio-caller.ts.
const KLIP = [
  'nomor-antrian',
  'silakan-menuju',
  'loket',
  ...[...'abcdefghijklmnopqrstuvwxyz'].map((h) => `huruf-${h}`),
  ...[...'0123456789'].map((a) => `angka-${a}`),
]
  .map((n) => `${DASAR}${n}.mp3`)
  .concat(`${DASAR}intro-antrian.wav`);

self.addEventListener('install', (e) => {
  // One missing clip (an unused letter) must not fail the whole install.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(KLIP.map((k) => c.add(k)))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(DASAR)) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const lama = await cache.match(e.request);
      const baru = fetch(e.request).then((res) => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      });
      if (!lama) return baru;
      e.waitUntil(baru.catch(() => {}));
      return lama;
    }),
  );
});

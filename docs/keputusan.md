# Keputusan

## Tahap 0

- TypeScript 6, bukan 7: `@astrojs/check`, `@astrojs/svelte`, dan `typescript-eslint` belum mendukung 7.
- Skrip (`scripts/*.ts`) dijalankan langsung oleh Node tanpa `tsx`. Karena itu impor relatif memakai akhiran `.ts`.
- `output: 'server'`: semua halaman dirender saat diminta.
- `id` berupa integer auto-increment. Waktu disimpan sebagai epoch milidetik.
- `sesi`, `loket_layanan`, dan `panggilan` tanpa `instansi_id`: instansinya mengikuti tabel induk.
- "Email atau username" disimpan dalam satu kolom `username`.
- `instansi` mendapat `wajib_no_hp` dan `prioritas_aktif`, karena bagian 7.1 dan 7.5 membutuhkannya.
- `jam_operasional.hari`: 0 = Minggu. `buka` dan `tutup` berformat `HH:MM`.
- Playwright ditambahkan di tahap pertama yang memakainya.
- `npm audit` melaporkan 4 temuan sedang dari `esbuild` lama di dalam `drizzle-kit`. Hanya alat pengembangan, tidak ikut berjalan di produksi.

## Tahap 1

- Sesi: token acak 256 bit di cookie `gilira_sesi`. Database hanya menyimpan hash SHA-256-nya.
- Sesi diperpanjang ke 12 jam paling sering sekali per jam, agar tidak setiap request menulis ke database.
- Akses diatur dari pola rute di `src/lib/auth/akses.ts`: `/admin` hanya admin, `/admin/laporan` admin dan supervisor, `/operator` semua peran staf. Hal yang sama berlaku untuk `/api/admin` dan `/api/operator`.
- Sesi dari instansi lain tidak berlaku di halaman instansi ini.
- CSRF: `security.checkOrigin` bawaan Astro tetap aktif. Middleware juga menolak semua request non-GET yang `Origin`-nya kosong atau tidak sama dengan `Host`. Pembanding `Host` dipakai karena Astro melaporkan host sebagai `localhost` bila `allowedDomains` tidak diisi.
- Rate limit disimpan di memori proses. Cukup karena aplikasi berjalan sebagai satu proses.
- `X-Forwarded-For` hanya dipercaya bila `TRUST_PROXY=1`, dan yang diambil adalah entri terakhir (yang ditambahkan proxy kita).
- CSP memakai `security.csp` bawaan Astro (hash otomatis untuk skrip dan style), ditambah direktif dasar di `astro.config.mjs`. CSP tidak aktif di `npm run dev`.
- Skrip `buat-admin` tidak menerima password sebagai argumen (agar tidak tersimpan di riwayat shell). Password diketik tersembunyi, atau lewat `GILIRA_PASSWORD` untuk otomasi.
- Cookie sesi bertanda `Secure` di produksi. `COOKIE_SECURE=0` mematikannya untuk pemasangan di jaringan lokal tanpa HTTPS. Pilihan ini lebih lemah, karena cookie bisa disadap di jaringan itu.
- Username disimpan huruf kecil.
- Skrip `dev` memuat `.env` lewat Node, karena Astro tidak memuatnya ke `process.env`.

## Dependency

| Paket                                                                                      | Alasan                                                   |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `astro`, `@astrojs/node`                                                                   | Framework dan server Node standalone sesuai spesifikasi. |
| `@astrojs/svelte`, `svelte`                                                                | Island untuk halaman operator dan admin.                 |
| `tailwindcss`, `@tailwindcss/vite`                                                         | Styling sesuai spesifikasi.                              |
| `better-sqlite3`, `drizzle-orm`                                                            | Database SQLite dan query bertipe.                       |
| `drizzle-kit`                                                                              | Membuat file migrasi dari skema.                         |
| `typescript`, `@types/node`, `@types/better-sqlite3`                                       | Tipe dan type check.                                     |
| `@astrojs/check`, `svelte-check`                                                           | Type check untuk file `.astro` dan `.svelte`.            |
| `vitest`                                                                                   | Tes unit dan integrasi.                                  |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-astro`, `eslint-plugin-svelte` | Lint untuk TS, Astro, dan Svelte.                        |
| `prettier`, `prettier-plugin-astro`, `prettier-plugin-svelte`                              | Format kode.                                             |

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

## Tahap 2

- Tiket hanya dihitung aktif pada tanggal antriannya. Tiket kemarin yang masih `menunggu` tidak menghalangi pengunjung mengambil nomor baru, dan tidak masuk daftar tunggu hari ini.
- Kuota harian menghitung semua tiket hari itu kecuali yang `dibatalkan`. Nomor yang dibatalkan membebaskan satu tempat kuota.
- Hari tanpa baris di `jam_operasional` dianggap tanpa batas jam. Jadi instansi baru dari `buat-admin` langsung bisa menerima tiket sebelum admin mengatur jam. Batas tutup tidak termasuk: jam 16:00 berarti pukul 16:00 sudah tutup.
- Nomor HP dinormalkan sebelum disimpan dan dibandingkan: pemisah dibuang, `+62`/`62` diganti `0`. Diterima 8 sampai 15 digit.
- Bila tiket kedua ditolak karena cookie yang sama, respons menautkan ke tiket itu. Bila yang cocok hanya nomor HP, tautan tidak diberikan, karena tiket itu bisa milik orang lain.
- Kode publik tiket: 10 karakter dari 31 huruf dan angka tanpa yang mirip (0/o, 1/i/l), sekitar 49 bit.
- Urutan "di depan" memakai `prioritas` lalu `id` (urutan dibuat). `id` dipakai karena naik terus dan tidak pernah sama, berbeda dengan stempel waktu.
- Estimasi waktu tunggu dikerjakan sekarang, bukan di Tahap 7, karena halaman daftar dan tiket menampilkannya. Bila tidak ada yang di depan, teksnya "sebentar lagi".
- Halaman tiket memakai polling tiap 10 detik. Tahap 4 menggantinya dengan SSE dan menyimpan polling sebagai cadangan.
- Warna instansi dipasang sebagai variabel CSS lewat `<style>` yang hash CSP-nya ditambahkan per request (`Astro.csp.insertStyleHash`). Nilainya divalidasi sebagai `#rrggbb`. Warna teks di atasnya dipilih otomatis (hitam atau putih) agar kontrasnya minimal 4,5:1.
- Akses data memakai tipe `Kueri`, sehingga fungsi repository bisa dipanggil dengan koneksi biasa maupun di dalam transaksi.

## Tahap 3

- "Operator masih punya tiket aktif" diperiksa per loket: tiket hari ini berstatus `dipanggil` atau `dilayani` dengan `loket_id` loket itu. Tiket tidak menyimpan operator, dan satu loket dipakai satu operator. Tiket kemarin yang tertinggal tidak mengunci loket.
- Panggil berikutnya mengambil dari semua layanan yang dilayani loket, dengan urutan prioritas lalu urutan dibuat.
- Transisi yang sah ada di satu tabel, `src/lib/antrian/aturan.ts`. Server memakainya untuk menolak aksi, dan halaman operator memakainya untuk menonaktifkan tombol. `selesai` hanya dari `dilayani`, agar durasi layanan selalu tercatat untuk estimasi.
- Peringatan panggil ulang muncul bila jumlah panggilan ulang (panggilan setelah yang pertama) melewati `maks_panggil_ulang`. Aksi tidak diblokir.
- `loket_id` tetap tersimpan setelah tiket dilewati, ditahan, atau selesai, sebagai riwayat. Memanggil kembali tiket ditahan atau dilewati menggantinya dengan loket yang memanggil.
- Panggil nomor tertentu untuk tiket ditahan atau dilewati dicatat sebagai panggilan `baru`. Hanya tombol "Panggil ulang" yang dicatat `ulang`.
- Transfer: kolom baru `tiket.transfer_ke_id` (migrasi `0001_transfer`) menautkan tiket lama ke tiket baru. Halaman tiket lama lalu menautkan ke nomor baru. Transfer tidak terkena kuota dan jam operasional, karena itu keputusan staf.
- Pilihan loket operator disimpan di `localStorage`, dan server memeriksanya di setiap request. Belum ada pembatasan operator mana boleh memakai loket mana.
- Halaman operator memakai polling tiap 5 detik. Tahap 4 menggantinya dengan SSE.
- Tes konkurensi menjalankan dua worker thread, masing-masing dengan koneksi SQLite sendiri ke file yang sama. Tes ini terbukti gagal bila transaksi dihapus atau diganti `deferred`. Di dalam aplikasi, semua request berbagi satu koneksi dalam satu proses, jadi transaksi menjadi pengaman kedua.
- `Ditolak` memakai field biasa, bukan parameter property, karena Node (skrip dan worker) hanya membuang tipe dan tidak mengubah sintaks TypeScript lain.
- Lint: aturan `no-undef` dimatikan untuk file Svelte. TypeScript sudah memeriksa nama yang tidak dikenal.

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

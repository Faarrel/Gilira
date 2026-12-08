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
- Akses diatur dari pola rute di `src/lib/auth/akses.ts`: `/admin` hanya admin, `/operator` hanya operator (lihat "Perubahan setelah desain": admin tidak lagi memanggil antrian). Hal yang sama berlaku untuk `/api/admin` dan `/api/operator`.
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
- (Diganti) Warna instansi dulu bisa diatur. Sekarang tema dikunci ke teal `design.md`, lihat "Perubahan setelah desain".
- Akses data memakai tipe `Kueri`, sehingga fungsi repository bisa dipanggil dengan koneksi biasa maupun di dalam transaksi.

## Tahap 3

- "Operator masih punya tiket aktif" diperiksa per loket: tiket hari ini berstatus `dipanggil` atau `dilayani` dengan `loket_id` loket itu. Tiket tidak menyimpan operator, dan satu loket dipakai satu operator. Tiket kemarin yang tertinggal tidak mengunci loket.
- Panggil berikutnya mengambil dari semua layanan yang dilayani loket, dengan urutan prioritas lalu urutan dibuat.
- Transisi yang sah ada di satu tabel, `src/lib/antrian/aturan.ts`. Server memakainya untuk menolak aksi, dan halaman operator memakainya untuk menonaktifkan tombol. (Diganti) `selesai` dulu hanya dari `dilayani`; sekarang juga dari `dipanggil`, lihat entri penghapusan "Mulai layani".
- Peringatan panggil ulang muncul bila jumlah panggilan ulang (panggilan setelah yang pertama) melewati `maks_panggil_ulang`. Aksi tidak diblokir.
- `loket_id` tetap tersimpan setelah tiket dilewati, ditahan, atau selesai, sebagai riwayat. Memanggil kembali tiket ditahan atau dilewati menggantinya dengan loket yang memanggil.
- Panggil nomor tertentu untuk tiket ditahan atau dilewati dicatat sebagai panggilan `baru`. Hanya tombol "Panggil ulang" yang dicatat `ulang`.
- Transfer: kolom baru `tiket.transfer_ke_id` (migrasi `0001_transfer`) menautkan tiket lama ke tiket baru. Halaman tiket lama lalu menautkan ke nomor baru. Transfer tidak terkena kuota dan jam operasional, karena itu keputusan staf.
- Pilihan loket operator disimpan di `localStorage`, dan server memeriksanya di setiap request. Belum ada pembatasan operator mana boleh memakai loket mana.
- Halaman operator memakai polling tiap 5 detik. Tahap 4 menggantinya dengan SSE.
- Tes konkurensi menjalankan dua worker thread, masing-masing dengan koneksi SQLite sendiri ke file yang sama. Tes ini terbukti gagal bila transaksi dihapus atau diganti `deferred`. Di dalam aplikasi, semua request berbagi satu koneksi dalam satu proses, jadi transaksi menjadi pengaman kedua.
- `Ditolak` memakai field biasa, bukan parameter property, karena Node (skrip dan worker) hanya membuang tipe dan tidak mengubah sintaks TypeScript lain.
- Lint: aturan `no-undef` dimatikan untuk file Svelte. TypeScript sudah memeriksa nama yang tidak dikenal.

## Tahap 4

- Satu kanal bus per instansi (`instansi:<id>`). Setiap aksi yang berhasil mengumumkan satu event setelah transaksinya commit: `tiket.dibuat` (ambil), `tiket.dipanggil` (panggil berikutnya, panggil nomor, panggil ulang), `tiket.diperbarui` (mulai, selesai, lewati, tahan, batal), `antrian.diubah` (transfer). `pengaturan.diubah` disiapkan untuk Tahap 6.
- Setiap aliran SSE tidak mengirim potongan perubahan. Pada setiap event, server menghitung ulang tampilan lengkap untuk klien itu dan mengirimnya dengan nama event tersebut. `snapshot` saat tersambung memakai bentuk yang sama. Klien cukup merender, dan tidak ada keadaan yang bisa melenceng setelah koneksi putus.
- Biayanya beberapa query SQLite per klien per event. Cukup untuk satu instansi dengan puluhan layar. Bila nanti perlu, event bisa disaring per layanan sebelum dihitung ulang.
- Id event naik terus selama proses hidup dan mulai dari 0 lagi setelah restart. `Last-Event-ID` tidak dipakai, karena setiap sambungan ulang sudah menerima snapshot.
- Hak akses diperiksa ulang pada setiap event. Aliran monitor ditutup bila tokennya dicabut, dan aliran operator ditutup bila sesinya berakhir.
- Klien (`src/lib/sse-klien.ts`) menutup `EventSource` pada error apa pun, lalu membukanya lagi dengan backoff 1 sampai 30 detik. Penyambungan ulang bawaan browser tidak dipakai, karena tidak punya backoff dan berhenti total pada respons HTTP error.
- Halaman tiket dan operator melakukan polling tiap 10 detik hanya selama SSE terputus. Pada halaman operator, polling ini juga mendeteksi sesi atau loket yang hilang (401/404), yang tidak bisa dilaporkan `EventSource`.
- Monitor menampilkan panggilan terakhir per tiket hari ini: nomor terbaru besar di tengah, sisanya sebagai riwayat. Panggil ulang memindahkan nomor itu ke atas lagi, bukan menggandakannya.
- Tombol "Mulai" di monitor sekarang membuka layar penuh. Tahap 5 menambahkan izin audio di tombol yang sama. (Diganti) Tombol dihapus, lihat entri "Monitor tanpa tombol Mulai".
- Seed membuat satu perangkat monitor (token acak 256 bit) beserta pengaturan monitornya, dan `npm run db:seed` mencetak URL-nya. Database yang di-seed sebelum Tahap 4 belum punya monitor sampai halaman admin di Tahap 6 tersedia.

### Tes end-to-end

- Playwright berjalan di build produksi (`npm run build` lalu `node dist/server/entry.mjs`) pada port 4398, dengan database terpisah `data/e2e.db`. Database ini dibuat ulang oleh `e2e/siapkan.ts` setiap kali tes dijalankan.
- Data e2e tidak punya jam operasional, jadi tes bisa dijalankan kapan saja. Token monitor dan akun admin-nya adalah nilai uji tetap di `e2e/konstanta.ts`, dan hanya berlaku di database sekali pakai itu.
- File tes berakhiran `.e2e.ts` agar tidak ikut dijalankan Vitest.
- Pembaruan real-time diperiksa dengan batas waktu 3 detik, jauh di bawah polling cadangan 10 detik. Jadi tes hanya lulus bila pembaruan datang lewat SSE. Hal ini sudah dibuktikan: dengan pengumuman event dimatikan, tes gagal.
- Hanya Chromium yang dipasang. Setelah diekstrak, ukurannya sekitar 744 MB di `%LOCALAPPDATA%\ms-playwright`, di luar folder proyek.

## Tahap 5

- Klip memakai satu format, MP3, karena semua browser bisa mendekodenya. Nama file ada di `public/audio/id/README.md`.
- `src/lib/audio/audio-caller.ts` memuat ke-39 klip saat halaman monitor dibuka (AudioContext boleh mendekode sebelum diizinkan bersuara). Tombol "Mulai" membuka izin suara. Panggilan yang datang sebelum tombol ditekan tidak dibacakan.
- Klip dirangkai dengan jeda 50 ms dan dijadwalkan di jam AudioContext. Satu panggilan dianggap selesai lewat timer sepanjang durasi rangkaian, bukan `onended`, supaya antrian putar tidak macet bila konteks audio tertahan.
- Panggilan masuk antrian putar berupa rantai promise. Panggilan yang gagal dicatat di konsol dan tidak menghentikan panggilan berikutnya.
- Nomor loket yang dibacakan adalah `nomor_tampil`, angka demi angka.
- Klip senyap dianggap sama dengan klip yang hilang. Placeholder senyap tetap disediakan supaya tidak ada 404, tetapi selama klip asli belum ada, monitor membacakan kalimat dengan `speechSynthesis` bahasa Indonesia. Jika tidak ada suara bahasa Indonesia, panggilan hanya tampil di layar dan peringatan dicatat di konsol. Teks cadangannya ada di `teks.suara`.
- Placeholder dibuat satu kali dari frame MP3 kosong (32 kbps, mono, 0,26 detik). Tidak ada skrip pembuatnya karena file ini akan diganti rekaman asli.
- `public/sw.js` hanya menangani `/audio/id/`. Saat dipasang, ia menyimpan semua klip ke cache. Setelah itu ia menyajikan klip dari cache sambil memperbarui cache di latar, jadi rekaman baru terpakai pada muatan berikutnya. Cakupannya hanya folder monitor instansi (`/[instansi]/monitor/`).
- CSP tidak perlu diubah, karena `script-src` buatan Astro sudah memuat `'self'`. Tes e2e memastikan service worker aktif di build produksi.
- Batas manfaat service worker: setelah dimuat, klip sudah tersimpan di memori, dan panggilan baru tetap butuh sambungan ke server. Cache berguna saat monitor dimuat ulang di jaringan yang lambat atau tidak stabil: klip langsung tersedia tanpa diunduh ulang.

## Tahap 6

- Halaman admin dibuat sebagai form Astro biasa, bukan island Svelte. Satu skrip kecil (`src/lib/form-admin.ts`) mengubah isi setiap `<form data-aksi>` menjadi JSON, lalu mengirimnya ke `POST /api/admin`. Setelah berhasil, halaman dimuat ulang supaya daftar diambil lagi dari server. Form admin tidak butuh state di browser, jadi Svelte di sini hanya menambah kode. Svelte tetap dipakai di halaman operator.
- Semua perubahan admin lewat satu endpoint dengan field `aksi`, sama seperti `/api/operator/aksi`. Skema Zod dan logikanya ada di `src/lib/admin/aksi.ts`, jadi bisa diuji tanpa server. Peran admin dicek di middleware.
- Setiap aksi berjalan dalam transaksi `IMMEDIATE` dan dicatat di `log_audit` beserta isiannya, kecuali password. Password di-hash sebelum transaksi dimulai, karena transaksi better-sqlite3 harus sinkron.
- Setelah setiap aksi, server mengirim `pengaturan.diubah`. Semua layar yang terbuka (monitor, operator, tiket) lalu menghitung ulang tampilannya. Monitor memperbarui nama, logo, zona waktu jam, teks berjalan, media, dan jumlah riwayat tanpa dimuat ulang. Halaman daftar dan tiket membaca database setiap kali diminta.
- Tidak ada tombol hapus. Layanan, loket, dan pengguna dinonaktifkan. Token monitor dicabut (`aktif = false`), sehingga sambungan SSE-nya langsung ditutup. Riwayat tiket dan audit tetap utuh.
- Admin tidak bisa menonaktifkan akunnya sendiri atau melepas peran adminnya sendiri, supaya tidak terkunci. Ganti password menghapus semua sesi pengguna itu. Pengguna yang dinonaktifkan langsung keluar, karena sesi selalu memeriksa `aktif`.
- Username tidak bisa diubah setelah dibuat. Slug instansi juga tidak bisa diubah dari admin, karena tercetak di QR dan URL monitor.
- Media samping diisi sebagai daftar URL, satu per baris. Jenisnya ditebak dari ekstensi (`.mp4`, `.webm`, `.ogv`, `.mov` berarti video). Belum ada unggah berkas. URL logo dan media harus diawali `https://` atau `/`.
- Lama layanan bawaan diisi dalam menit di form, tetapi disimpan dalam detik (`waktu_layanan_default_detik`).
- Jam operasional disimpan sebagai tujuh baris sekaligus. Hari tanpa baris berarti buka sepanjang hari. Form menampilkannya sebagai 00:00–23:59, jadi setelah disimpan menit terakhir hari itu ikut tertutup.
- QR dibuat di server sebagai SVG. QR per layanan mengarah ke `/[instansi]/?layanan=ID`, dan halaman daftar langsung memilih layanan itu. Alamat di QR memakai `ALAMAT_PUBLIK` bila diisi. Kalau kosong, dipakai alamat yang sedang dibuka admin. Isi `ALAMAT_PUBLIK` bila aplikasi berada di belakang reverse proxy.
- Log audit menampilkan paling banyak 200 entri terbaru, tanpa filter dan tanpa halaman berikutnya.
- Kolom `tema` di `pengaturan_monitor` belum dipakai, karena monitor hanya punya satu tema.

## Tahap 7

- Definisi di laporan, yang juga tertulis di halamannya:
  - Waktu tunggu dihitung dari tiket diambil sampai panggilan pertama. Dipakai panggilan pertama di tabel `panggilan`, bukan `tiket.dipanggil_pada`, karena kolom itu tertimpa setiap kali tiket dipanggil ulang.
  - Lama layanan dihitung dari panggilan terakhir sampai "Selesai" (dulu dari "Mulai layani").
  - Tidak hadir = dilewati ÷ (selesai + dilewati).
  - Jam tersibuk dihitung dari jam tiket diambil, menurut zona waktu instansi.
  - Semua status yang dihitung adalah status tiket saat laporan dibuka.
- Tiket yang ditransfer berstatus `selesai`, jadi ikut dihitung di "Selesai". Jumlahnya juga ditampilkan terpisah.
- Performa per loket memakai loket terakhir yang menangani tiket itu.
- Laporan memuat semua tiket dalam rentang ke memori, lalu menghitungnya dengan fungsi biasa (`hitungLaporan`) supaya angkanya mudah diuji. Rentang paling panjang 366 hari. Kalau data sudah sangat besar, hitungannya bisa dipindah ke SQL.
- Filter laporan memakai form GET biasa, jadi URL-nya bisa disimpan atau dibagikan. Tanggal yang terbalik ditukar otomatis. Filter yang tidak valid kembali ke hari ini dengan pesan.
- Ekspor CSV berisi satu baris per tiket, tanpa nama dan nomor HP. Formatnya:
  - Pemisah koma dengan BOM UTF-8.
  - Waktu tunggu dan lama layanan dalam detik bulat, supaya tidak ada masalah tanda desimal.
  - Teks yang diawali `=`, `+`, `-`, atau `@` diberi awalan `'`, supaya tidak dijalankan sebagai rumus.
  - Excel dengan pengaturan wilayah Indonesia memakai `;` sebagai pemisah. Di sana file perlu dibuka lewat Data › Dari Teks/CSV.
- Menu admin hanya menampilkan halaman yang boleh dibuka sesuai peran (`peranUntuk`).
- Mode kiosk:
  - `?kiosk=1` memperbesar seluruh tampilan 1,5 kali lewat ukuran font root, dan hanya menampilkan isian yang wajib.
  - Halaman beranda kiosk dimuat ulang setelah 60 detik tanpa sentuhan, supaya jumlah antrian dan jam buka tetap baru.
  - Halaman tiket kiosk menampilkan tombol Cetak, tombol Selesai, dan QR menuju halaman tiket. Setelah 15 detik, halaman kembali ke beranda kiosk. Hitung mundur diulang dari awal setelah dialog cetak ditutup.
- Setiap tiket dari kiosk mendapat id pengunjung acak baru, tanpa cookie. Kalau tidak, pengunjung kedua akan ditolak karena "masih punya nomor aktif". Akibatnya, aturan satu tiket aktif tidak berlaku di kiosk. Dengan cookie pun aturan ini mudah diakali, dan batas 10 tiket per menit per IP tetap berlaku.
- Cetak thermal: `?kertas=58` atau `80` (bawaan 80) hanya mengatur lebar isi (48 mm atau 72 mm). Ukuran kertas diatur oleh driver printer. Halaman cetak bernama `thermal` membuang margin hanya untuk tiket. Isi cetakan: nama instansi, nomor, layanan, jumlah antrian di depan, waktu ambil, dan QR. Ini sudah diuji dengan media print di Chromium, tetapi belum dengan printer thermal sungguhan.
- QR di layar disembunyikan dari pembaca layar (`aria-hidden`), karena alamatnya tidak berguna dibacakan.
- Pemeriksaan aksesibilitas: semua isian dan tombol di halaman publik, monitor, dan admin punya label atau teks. Bahasa halaman `id`. Status tiket diumumkan lewat `aria-live`. Target sentuh minimal 44 px. Belum diperiksa dengan pembaca layar sungguhan atau dengan axe.

## Tahap 8

- Migrasi dijalankan setiap kali aplikasi dimulai (systemd `ExecStartPre`, perintah container Docker). Migrasi yang sudah jalan dilewati, jadi aman diulang, dan memperbarui cukup dengan build lalu restart.
- Docker: dua tahap di `node:24-slim` (glibc, cocok dengan binary siap pakai better-sqlite3 dan argon2). Image ikut membawa `scripts/` dan `src/lib/` karena skrip migrasi, buat-admin, dan backup dijalankan langsung dengan Node. Container berjalan sebagai user `node` dengan data di volume `/app/data`.
- Reverse proxy: semua `proxy_set_header` nginx ditulis di level `server`. Satu `proxy_set_header` di dalam `location` akan membuang semua header warisan untuk location itu. `X-Forwarded-For` diisi ulang dengan `$remote_addr`, bukan ditambahkan, supaya pengunjung tidak bisa memalsukan IP untuk rate limit. `/api/stream` mematikan buffering dan cache, dengan timeout baca 1 jam. Caddy memakai `flush_interval -1`.
- Backup memakai API backup online better-sqlite3, jadi aman saat aplikasi berjalan. Salinan diubah ke `journal_mode = DELETE` agar menjadi satu file, lalu diperiksa dengan `integrity_check`. Nama file memakai waktu UTC agar urutannya tidak berubah saat jam musim berganti. Rotasi hanya menghapus file dengan pola nama `gilira-YYYYMMDD-HHMMSS.db`.
- Jadwal backup harian lewat timer systemd (23.30). Untuk Docker, jadwal diserahkan ke cron host.
- Yang diuji di mesin ini (Windows, tanpa Docker dan Linux): clone bersih, `npm ci`, build, migrasi, buat-admin, `npm start`, login, header SSE, dan backup. Dockerfile, compose, unit systemd, nginx, dan Caddy belum dijalankan sungguhan.

## Desain (design.md)

- Token warna dari `design.md` §3 ada di `src/styles/global.css` lalu dipetakan ke Tailwind (`@theme inline`). Palet bawaan Tailwind dihapus (`--color-*: initial`), jadi kelas seperti `bg-slate-100` tidak lagi menghasilkan warna. Komponen hanya memakai nama token, tidak menulis hex.
- Komponen bersama ditulis sebagai kelas CSS (`.tombol`, `.kartu`, `.kolom`, `.lencana`, `.tabel`, `.modal`, `.umpan`, `.galat`). Dengan begitu Astro dan Svelte tampil sama.
- Font Poppins 400–700 subset latin, sekitar 8 KB per berat, disalin sekali dari paket npm `@fontsource/poppins` 5.3.1 ke `public/fonts/` bersama lisensi OFL. Tidak ada dependency baru.
- Ikon digambar sendiri sebagai SVG inline (`src/lib/ikon.ts`), tanpa CDN atau font ikon. Ikon lencana status memakai CSS `mask` dengan data URI (CSP `img-src` sudah mengizinkan `data:`), sehingga JS cukup mengganti `data-status`.
- Tinggi tombol staf 44 px, bukan 40 px seperti di `design.md`. Alasannya CLAUDE.md §11 dan `design.md` §8 mewajibkan target sentuh minimal 44 px.
- Admin: daftar `<details>` diganti tabel, dan tombol Tambah/Ubah membuka modal `<dialog>`.
  - Simpan nonaktif sampai kolom wajib terisi.
  - Setelah tersimpan, halaman dimuat ulang lalu menampilkan dialog sukses (Tutup, dan "Tambah lagi" untuk formulir tambah), tanpa tutup otomatis.
- Operator:
  - Kartu sapaan dengan tombol Panggil berikutnya, lalu tiga kartu statistik (`dataOperator().statistik`).
  - Tabel antrian menunggu dengan saringan per layanan dan 10 baris per halaman, ditambah tabel ditahan dan dilewati.
  - Panel tiket aktif di kanan, bertanda amber saat dipanggil. Pilihan loket ada di kartu sapaan, bukan di bilah atas, karena bilah atas dirender Astro, sedangkan loket dipilih di island Svelte.
- Daftar: kartu layanan membuka formulir singkat, berupa lembar bawah di ponsel dan modal di layar lebar. Kiosk tanpa isian wajib langsung mengambil nomor. `?layanan=ID` langsung membuka formulir layanan itu.
- Monitor:
  - Selalu tema gelap, dengan pembagian 65/35 dan bilah bawah berisi teks berjalan dan jam.
  - Panggilan baru berkedip 3 detik. Dengan `prefers-reduced-motion`, kedip diganti latar statis selama 3 detik.
- Grafik laporan berupa batang SVG dengan label nilai, karena CSP memblokir atribut `style` inline.
- Belum dibuat. Ini fitur baru di `design.md` yang tidak ada di spesifikasi CLAUDE.md, jadi menunggu keputusan:
  - tambah tiket manual
  - pencarian dengan saran otomatis
  - kotak centang dan aksi massal di tabel
  - notifikasi di bilah atas
  - panel detail untuk tiket yang dipilih
  - menu gerigi
- Sidebar staf tetap 72 px di ponsel. Halaman staf dirancang untuk layar lebar dan tablet.

## Perubahan setelah desain

- Tema dikunci ke teal `design.md` (`#0f766e`). Pengaturan warna utama, `src/lib/warna.ts`, dan gaya inline per instansi dihapus, atas permintaan pengguna. Kolom `warna_utama` dibiarkan tanpa dipakai, karena menghapusnya membuat drizzle-kit membangun ulang tabel `instansi`.
- Mode pendaftaran manual, kolom `instansi.mode_pendaftaran`:
  - `jadwal` (bawaan) mengikuti jam operasional, `buka` selalu buka (juga di hari libur), `tutup` selalu tutup.
  - Diatur admin di kartu "Pendaftaran" pada halaman Layanan & loket, lewat aksi `pendaftaran.atur` yang tercatat di log audit.
  - Saat ditutup manual, pengunjung melihat "Pendaftaran sedang ditutup oleh petugas", bukan pesan jam operasional.
- Peran admin dan operator dipisah. `/operator` dan `/api/operator` (termasuk aliran SSE operator) hanya untuk operator. Admin mengatur sistem dan tidak memanggil antrian.
  - Staf yang membuka halaman di luar perannya diarahkan ke halaman awalnya, bukan mendapat teks 403. API tetap menjawab 403.
- Hapus layanan, loket, dan pengguna memakai hapus lunak (kolom `dihapus_pada`), bukan `DELETE`:
  - Tiket, panggilan, dan log audit merujuk ke baris itu. Menghapusnya akan merusak laporan dan riwayat.
  - Baris yang dihapus juga dinonaktifkan, jadi aturan "aktif" yang sudah ada otomatis berlaku. Baris itu hilang dari semua daftar admin dan tidak bisa diubah lagi.
  - Indeks unik awalan layanan dan username menjadi indeks parsial (`where dihapus_pada is null`), jadi awalan dan username bisa dipakai lagi. Migrasi `0003` hanya mengganti indeks, tanpa membangun ulang tabel.
  - Layanan atau loket yang masih punya tiket aktif hari ini tidak bisa dihapus. Menghapusnya akan membuat pengunjung menunggu tanpa ada yang memanggil.
  - Admin tidak bisa menghapus akun sendiri. Sesi pengguna yang dihapus langsung diputus.
  - Layanan yang dihapus juga tidak muncul di saringan laporan, tetapi tiketnya tetap ikut dihitung.
- Pendaftaran per layanan: setiap layanan punya halaman sendiri, `/[instansi]/layanan/[id]`.
  - Halaman daftar kini hanya berisi kartu tautan. Formulir di halaman layanan selalu mengirim layanan milik halaman itu, tanpa pilihan lain.
  - Halaman layanan menampilkan jumlah menunggu, perkiraan tunggu, nomor yang sedang dipanggil, dan sisa kuota.
  - Pengunjung yang sudah punya nomor aktif di layanan itu langsung diberi tautan ke tiketnya, tanpa formulir.
  - QR per layanan menuju halaman ini. Tautan lama `?layanan=ID` dialihkan ke sana, jadi QR yang sudah tercetak tetap berfungsi.
  - Kiosk di halaman layanan kembali ke daftar setelah 30 detik tanpa sentuhan. Lembar bawah (bottom sheet) dihapus karena tidak dipakai lagi.
- Tombol kecil operator (Panggil ulang, Lewati, Tahan) menumpuk ikon di atas label agar tetap muat di panel sempit.
- Bunyi pembuka `public/audio/id/intro-antrian.wav` diputar sebelum setiap panggilan.
  - Bunyi ini opsional: jika filenya tidak ada, panggilan langsung dimulai dari kata-katanya. Jika klip kata hilang, bunyi pembuka tetap diputar sebelum suara browser.
  - File ini ikut disimpan service worker (cache `v3`) agar tetap terdengar saat offline.
- Fitur transfer dihapus atas permintaan pengguna: aksi, tombol operator, dan tautan di halaman tiket.
  - Kolom `transfer_ke_id` tetap ada untuk data lama. Laporan hanya menampilkan jumlah tiket yang dipindah bila ada.
- Monitor diganti: satu kartu besar untuk panggilan yang sedang diumumkan, ditambah satu kartu per loket. Riwayat panggilan, jumlah menunggu, dan pengaturan "jumlah riwayat" dihapus.
  - Kartu loket menampilkan tiket yang sedang dipanggil atau dilayani loket itu.
  - Panggilan yang datang bersamaan masuk antrian di monitor. Masing-masing tampil di kartu besar dan menyalakan kartu loketnya selama suaranya diputar (minimal 4 detik). Panggilan berikutnya menyusul setelahnya, dan sisa antrean ditampilkan, misalnya "1 panggilan lagi". Kartu loket selalu langsung menampilkan keadaan terbaru.
  - Dua operator tetap tidak bisa mendapat tiket yang sama, karena "panggil berikutnya" berjalan dalam transaksi `BEGIN IMMEDIATE` (tes konkurensi Tahap 3).
  - Media samping hanya mengambil tempat bila ada media. Tanpa media, kartu panggilan memakai lebar penuh.
  - Event `tiket.dipanggil` kini membawa `loketId` dan nama layanan.
- Monitor memakai tema terang yang sama dengan situs, menggantikan monitor gelap di design.md §3.5. Setiap kartu loket punya warna sendiri (menurut urutannya di monitor itu). Loket yang sedang diumumkan tampil penuh dengan warnanya. Kartu besar tetap memakai warna utama situs. Kartu memakai garis tipis bawaan situs, tanpa garis tebal berwarna. Header dan teks berjalan dibuat lebih tipis.
  - Ukuran teks monitor mengikuti tinggi layar (`Dasar` dengan `tv`), jadi tetap terbaca di 720p maupun 4K.
- Monitor memilih loket, bukan layanan, dan paling banyak 4 loket (`MAKS_LOKET_MONITOR`) supaya tulisan tetap besar. Ini menyimpang dari CLAUDE.md §5 (`layanan_ditampilkan`).
  - Kolom baru `loket_ditampilkan` (migrasi 0004, tanpa membangun ulang tabel). Kosong berarti 4 loket aktif pertama. `layanan_ditampilkan` tidak dipakai lagi.
  - Monitor hanya menampilkan dan membunyikan panggilan dari loket pilihannya. Layanan dengan lebih dari 4 loket dibagi ke beberapa monitor.
  - Kartu loket selalu satu baris (1–4 kolom), dengan 4 warna.
- Halaman daftar dan halaman layanan tersambung ke `GET /api/stream?jenis=daftar&instansi=…`, yang hanya mengirim `{ buka }`. Saat nilainya berubah (admin membuka atau menutup pendaftaran), halaman dimuat ulang, jadi form tidak tampil lagi saat pendaftaran ditutup.
  - Batasan: pergantian buka/tutup menurut jam operasional baru terlihat pada event berikutnya di instansi itu, misalnya tiket baru atau panggilan, bukan tepat pada menitnya. Server tetap menolak pengambilan tiket di luar jam.

- Alamat ramah: setiap layanan punya alamat pendek `/[instansi]/[slug]`, misalnya `/contoh/bpjs` (kolom `layanan.slug`, migrasi 0005).
  - Alamat dibuat dari nama saat layanan dibuat dan bisa diubah admin. Mengganti nama layanan tidak mengubah alamatnya, supaya QR yang sudah dicetak tetap berlaku.
  - Kata yang dipakai halaman lain (`tiket`, `monitor`, `masuk`, `operator`, `admin`, `layanan`) tidak boleh dipakai. Migrasi mengisi alamat layanan lama dari namanya, lalu menambahkan id bila ada yang bentrok.
  - Alamat lama `/[instansi]/layanan/[id]` dan `/[instansi]/?layanan=ID` diarahkan (301) ke alamat baru.
  - Halaman daftar semua layanan dihapus atas permintaan pengguna. `/[instansi]/` kini hanya berisi ajakan memindai QR. Kiosk jadi per layanan (`/[instansi]/[slug]?kiosk=1`), dan setelah mencetak tiket kembali ke halaman layanannya.
  - Menu admin "QR pendaftaran" menjadi "Alamat & QR": QR tiap layanan untuk dicetak, ditambah alamat masuk, operator, dan admin untuk petugas.
- Dihapus dari antarmuka atas permintaan pengguna, dengan kolom database tetap disimpan:
  - Media samping monitor.
  - Pilihan "pengunjung prioritas". Logika urutan prioritas tetap ada dan teruji, tetapi tidak bisa diaktifkan.
  - Kartu "Aturan antrian": lama layanan bawaan, batas panggil ulang, dan wajib nomor HP. Nilainya tetap bawaan (300 detik dan 3). Migrasi 0005 mematikan `prioritas_aktif` dan `wajib_no_hp` supaya tidak ada pengaturan tersembunyi yang masih menyala.
- Logo diunggah, bukan diisi alamatnya. Browser memperkecil gambar (sisi terpanjang 512 px) dan mengubahnya ke WebP sebelum dikirim, jadi server tidak butuh pustaka gambar.
  - Batasnya 2 MB untuk gambar yang dipilih dan untuk file yang diterima. Server hanya menerima WebP (diperiksa dari header file).
  - File disimpan di `data/unggahan/` (di samping database) dengan nama acak, dan disajikan lewat `/unggahan/[berkas]` dengan cache permanen. Logo lama dihapus saat diganti.
  - Browser yang tidak bisa membuat WebP (Safari lama) mendapat pesan untuk memakai browser lain.
- Laporan diunduh sebagai PDF, bukan CSV. Isinya header berwarna, lima kotak ringkasan, tabel per status, per jam, dan per loket, dengan nomor halaman.
  - Huruf yang tidak tersedia di font standar PDF (di luar Latin) diganti `?`, jadi pembuatan PDF tidak pernah gagal.
- Pengambilan nomor dibatasi per IP: 3 per menit dan 10 per jam (sebelumnya 10 per menit). Pengunjung tidak diverifikasi, jadi ini satu-satunya rem untuk spam.
  - Kiosk dan Wi-Fi tamu memakai satu IP untuk banyak orang. IP seperti itu dibebaskan lewat `IP_KIOSK`.
  - Batasnya disimpan di memori, jadi hilang saat server dimulai ulang. Ini cukup karena aplikasi berjalan sebagai satu proses.
- Tabel admin dirapikan: baris terakhir tanpa garis, ujung kiri dan kanan sejajar dengan judul kartu, batang bernilai 0 tidak digambar, dan lebar kolom angka diatur. Detail log audit tampil sebagai pasangan "kunci: nilai", bukan JSON mentah.
- Alamat tanpa slug instansi, dengan kata berbahasa Inggris, atas permintaan pengguna. Ini menyimpang dari CLAUDE.md §4.
  - Rute: `/<layanan>`, `/ticket/<kode>`, `/monitor/<token>`, `/login`, `/operator`, `/admin`, `/admin/users`, `/admin/monitors`, `/admin/settings`, `/admin/qr`, `/admin/reports`, `/admin/audit`.
  - Satu instalasi melayani satu instansi: halaman memakai instansi pertama (`instansiUtama`). Skema tetap punya `instansi_id` di semua tabel; untuk banyak instansi, `instansiUtama` diganti pencarian menurut nama host.
  - Monitor mencari instansinya dari token, bukan dari alamat.
  - Alamat `/api/...` dan `/unggahan/...` tetap, karena tidak dilihat pengunjung dan logo lama tersimpan dengan alamat itu.
  - Alamat lama (`/contoh/...`, `/layanan/[id]`, `?layanan=ID`) tidak diarahkan lagi: aplikasi belum dipasang di tempat nyata, jadi belum ada QR cetakan yang perlu dijaga. QR yang dicetak saat uji coba harus dicetak ulang.
  - Kata yang tidak boleh jadi alamat layanan: nama halaman di atas ditambah folder `public/` (`audio`, `fonts`, `logo`) dan `api`, `unggahan`.
- Satu akun operator untuk satu loket. Admin memilih loket di menu Pengguna (kolom `pengguna.loket_id`, migrasi 0006).
  - Server mengambil loket dari akun, bukan dari permintaan: `/api/operator/aksi`, `/api/operator/data`, dan aliran SSE operator mengabaikan loket yang dikirim klien.
  - Akun tanpa loket aktif melihat pesan untuk menghubungi admin. Aliran SSE ditutup saat admin mengganti loket akun, lalu halaman memuat ulang.
  - Satu loket boleh dipakai beberapa akun (misalnya shift pagi dan sore).
- Halaman operator tanpa pintasan keyboard, karena tombol bisa tertekan tanpa sengaja. Kartu tiket aktif punya satu tombol besar yang berganti sesuai langkah: Panggil berikutnya, lalu Selesai. Panggil ulang, Lewati, dan Tahan hanya muncul saat ada tiket aktif.
- Logo Gilira (`public/logo/gilira.webp`, 256 px, dari `public/logo/Gilira.png`) dipakai di header situs, login, menu staf, dan favicon. Logo yang diunggah admin hanya tampil di monitor.
  - Warna logo disamakan dengan palet situs oleh `scripts/warna-logo.ts`: biru tua menjadi `primary-900`, biru menjadi `primary-500`. Varian `gilira-terang.webp` (putih dan teal muda) dipakai di sidebar staf yang gelap, tanpa kotak putih. Skrip memakai `sharp` yang sudah terpasang bersama Astro, jadi tidak ada dependency baru. Jalankan ulang bila `Gilira.png` diganti.
- Font tetap Poppins, tetapi teks dasar 16 px dengan ketebalan 500 (sebelumnya 14 px, 400), tombol dan label 600, dan `text-xs`/`text-sm` naik satu langkah (13 dan 15 px). Tidak ada file font baru: berat 500 sudah ada.
- Halaman 404 khusus (`src/pages/404.astro`). Halaman yang tidak menemukan datanya mengembalikan `new Response(null, { status: 404 })`; Astro hanya menampilkan 404.astro untuk respons 404 tanpa isi.
  - Di `npm run dev`, halaman 404 tampil tanpa CSS karena CSP memblokir style inline dari Vite di halaman error. Build produksi tidak terkena (diuji di e2e).
- Responsive: tabel di dalam wadah gulir diberi `position: relative`, karena label `sr-only` di dalamnya (posisi absolut) melebarkan seluruh halaman di ponsel. Tombol boleh turun baris. Di ponsel, kartu tiket aktif operator tampil paling atas dan statistik jadi satu baris. Diperiksa di 375, 768, 1280×720, dan 1440 px.
- Batas lokasi pendaftaran, bisa dinyalakan dan dimatikan admin di Pengaturan (kolom `batas_lokasi`, `lokasi_lat`, `lokasi_lng`, `radius_meter`, migrasi 0007).
  - Saat menyala, halaman layanan meminta lokasi browser sebelum mengambil nomor, dan server menolak bila lokasi tidak dikirim atau jaraknya (haversine) melebihi radius. Lokasi pengunjung hanya dipakai untuk pengecekan, tidak disimpan atau dicatat.
  - Radius minimal 50 m (bawaan 150 m), karena GPS di dalam gedung bisa meleset puluhan meter.
  - IP di `IP_KIOSK` dibebaskan: kiosk ada di lokasi dan sering tidak punya GPS. Penanda `kiosk` dari browser tidak membebaskan, karena bisa dipalsukan.
  - Batasan: lokasi dikirim oleh browser, jadi orang yang sengaja memalsukan GPS tetap bisa lolos. Fitur ini mencegah pendaftaran iseng dari jauh, bukan penipuan. Geolocation hanya berjalan di HTTPS (atau localhost).
  - Halaman layanan yang terbuka memuat ulang sendiri saat fitur dinyalakan atau dimatikan (aliran `jenis=daftar` kini juga mengirim `lokasi`).
  - Admin menandai titik dengan mengklik peta (Leaflet dengan ubin OpenStreetMap), bukan mengetik lintang dan bujur. Lingkaran radius tampil di peta, dan klik pertama dari jauh langsung memperbesar ke titik itu. Ubin peta hanya dimuat di halaman Pengaturan admin, tidak pernah di halaman pengunjung.
  - Ubin OSM meminta header Referer, sedangkan situs memakai `Referrer-Policy: same-origin`. Karena itu lapisan peta memakai `referrerPolicy: 'strict-origin-when-cross-origin'`, yang hanya mengirim asal situs. Untuk lalu lintas besar, kebijakan OSM menyarankan penyedia ubin sendiri. Satu halaman admin jauh di bawah batas itu.
- Tombol keluar pindah dari bawah sidebar ke menu profil di kanan atas (`Profil.astro`, berbasis `<details>`). Keluar selalu meminta konfirmasi lewat dialog, supaya satu klik yang tidak sengaja tidak mengakhiri sesi petugas.
- Layar QR berganti (menu admin **Layar monitor**, bersama monitor panggilan, rute publik `/qr/<token>`, migrasi 0008: `instansi.wajib_qr`, `perangkat_monitor.jenis`).
  - Layar QR memakai tabel `perangkat_monitor` dengan `jenis = 'qr'`, bukan tabel baru: token, cabut, dan nama sama persis dengan monitor panggilan. Daftar layanannya disimpan di `layanan_ditampilkan`. Token monitor panggilan tidak membuka layar QR, dan sebaliknya.
  - Satu layar menampilkan 1–4 layanan. Admin memilih sendiri: satu QR per layar, atau satu layar untuk beberapa layanan. Tata letak menyesuaikan jumlahnya (1 penuh, 2–3 berdampingan, 4 dalam kisi 2×2).
  - Isi QR: `/<layanan>?t=<token>`. Token = nomor jendela 30 detik + HMAC-SHA256 atas layanan dan jendela, berlaku 3 jendela (sampai 90 detik) agar pindaian tepat sebelum berganti tetap sah. Tidak ada yang disimpan di database.
  - Saat dibuka, token ditukar dengan cookie izin `gilira_izin` (HttpOnly, 10 menit, untuk satu layanan), lalu alamat dialihkan ke versi bersih tanpa `t`. Tautan di address bar jadi tidak berguna bila dibagikan.
  - Toggle **Wajib pindai QR berganti** (bawaan mati). Saat menyala, halaman layanan menampilkan ajakan memindai, dan `POST /api/tiket` menolak (403) tanpa izin yang sah. QR cetak di menu Alamat & QR ikut berhenti berlaku, dan halaman itu menampilkan peringatan. IP di `IP_KIOSK` dibebaskan.
  - Layar mengambil QR baru dari `GET /api/layar-qr` tepat setelah jendela berganti (polling 30 detik, bukan SSE: QR berubah karena waktu, bukan karena event).
  - Batasan: kunci HMAC dibuat acak saat server mulai. Restart membatalkan izin yang sedang berjalan (pengunjung cukup memindai lagi), dan beberapa proses server tidak saling menerima token. Pindahkan kunci ke environment variable bila nanti berjalan lebih dari satu proses. Orang di lokasi tetap bisa memotret QR dan mengirimnya, tetapi foto itu basi dalam 90 detik.
- Kiosk hanya bisa dibuat admin (menu **Perangkat**, `perangkat_monitor.jenis = 'kiosk'`, tanpa migrasi karena kolom `jenis` berupa teks).
  - Mode kiosk kini memakai token rahasia (`/kiosk/<token>`, lalu `/<layanan>?kiosk=<token>`), bukan `?kiosk=1`. Server memeriksa token di halaman layanan, halaman tiket, dan `POST /api/tiket`, jadi pengunjung tidak bisa menyalakan mode kiosk sendiri untuk melewati batas per IP, wajib QR, atau batas lokasi.
  - Satu kiosk bisa menawarkan 1–4 layanan. Satu layanan: langsung ke formulirnya. Lebih dari satu: layar pilih layanan, dan halaman layanan punya tombol "Pilih layanan lain". Tanpa sentuhan selama 60 detik, kiosk kembali ke layar awalnya.
  - `IP_KIOSK` tetap berlaku seperti sebelumnya (bebas batas per IP, lokasi, dan QR) untuk jaringan bersama yang sudah ada di lokasi.
- Menu admin disusun ulang menurut tugas:
  - **Pendaftaran** (`/admin/registration`, menggantikan "Alamat & QR"): buka/tutup pendaftaran (pindah dari halaman Layanan), wajib pindai QR, batas lokasi (pindah dari Pengaturan), QR cetak, dan alamat petugas. QR cetak tampil redup dan tombol cetaknya mati selama wajib QR menyala, dengan alasan yang jelas.
  - **Perangkat** (`/admin/devices`, menggantikan "Layar monitor"): satu kartu per jenis (monitor panggilan, layar QR, kiosk), masing-masing dengan penjelasan singkat dan tombol tambah sendiri.
- Perilaku simpan di admin:
  - Hasil simpan tampil sebagai toast di kanan atas yang hilang sendiri (5 detik, 10 detik bila ada "Tambah lagi"), menggantikan dialog sukses yang harus ditutup.
  - Setelah simpan, halaman dimuat ulang di posisi gulir yang sama.
  - Formulir di halaman (bukan modal) baru bisa disimpan setelah ada perubahan, dan browser memperingatkan bila halaman ditinggal dengan perubahan yang belum disimpan.
  - Pilihan tunggal yang langsung berlaku (wajib pindai QR) memakai saklar yang tersimpan begitu diubah. Bila gagal, saklar kembali ke posisi semula dan pesannya tampil.
- Halaman layanan tanpa izin pindai (wajib QR menyala) hanya menampilkan nama layanan dan ajakan memindai, tanpa angka antrian. Halaman yang sedang terbuka memuat ulang sendiri saat aturan ini diubah (aliran `jenis=daftar` kini juga mengirim `qr`).
- Izin QR diperketat:
  - Membuka tautan QR yang basi atau palsu saat wajib QR menyala langsung mencabut izin yang masih tersimpan di browser itu, dan halaman menjelaskan bahwa kodenya kedaluwarsa. Sebelumnya, browser yang baru memindai QR segar masih bisa memakai tautan lama selama izin 10 menitnya berlaku.
  - Satu pindaian berlaku untuk satu nomor: izin dihapus begitu nomor berhasil diambil.
- Peran supervisor dihapus atas permintaan pengguna. Peran tinggal `admin` (mengatur sistem dan melihat laporan) dan `operator` (memanggil antrian dari satu loket).
  - Migrasi 0009 membuat ulang tabel `pengguna` dengan CHECK `peran in ('admin', 'operator')`, dan mengubah supervisor yang sudah ada menjadi operator lebih dulu, supaya mereka tetap bisa memanggil dari loketnya.
  - Drizzle menjalankan migrasi di dalam transaksi, sedangkan `PRAGMA foreign_keys=OFF` diabaikan di dalam transaksi, jadi membuat ulang tabel yang dirujuk tabel lain gagal. `migrasi()` kini mematikan foreign key di koneksi sebelum migrasi, menjalankan `foreign_key_check` setelahnya, lalu menyalakannya lagi, sesuai prosedur perubahan skema di dokumentasi SQLite.
- `design.md` diganti dengan desain baru dari gambar referensi pengguna (branch `desain-baru`): palet Hijau Hutan, bingkai putih dengan panel abu dan kartu putih bersudut besar, sidebar berlabel, tombol pil, kartu sorotan bergradien, dan grafik batang pil dengan pola garis miring. Fitur tidak berubah. Keputusan lama yang tetap berlaku: monitor bertema terang dengan warna per loket, dan tanpa warna per instansi. Font diusulkan pindah dari Poppins ke Plus Jakarta Sans, disalin dari `@fontsource` seperti Poppins, saat desain diterapkan.
- Tahap 1 desain baru: token warna Hijau Hutan, font Plus Jakarta Sans 400–700 subset latin (disalin dari `@fontsource/plus-jakarta-sans` 5.3.1 bersama lisensi OFL, tanpa dependency baru; file Poppins dihapus), komponen dasar (kartu tanpa garis, tombol pil, chip status), dan kerangka staf (sidebar berlabel dengan grup Menu dan Umum, bilah atas, panel konten, kartu status pendaftaran untuk admin). Di bawah 1024 px, termasuk ponsel, sidebar tetap ikon saja seperti sebelumnya. Tombol staf tetap 44 px.
  - `public/logo/Gilira.png` tidak ada lagi di folder, jadi logo hijau dibuat sekali dari `gilira.webp` teal. `scripts/warna-logo.ts` sudah memakai warna baru dan bisa dijalankan ulang bila `Gilira.png` dikembalikan.
- Tahap 2 desain baru: halaman operator dan admin ditata ulang tanpa mengubah fitur.
  - Operator: judul halaman adalah nama loket. Empat kartu statistik (menunggu sebagai sorotan, sedang dipanggil, selesai, dilewati), kartu tiket aktif dengan satu tombol langkah berikutnya, kartu gelap berisi pewaktu dan tombol bulat Panggil ulang, Lewati, Tahan, lalu daftar ditahan, tabel menunggu, dan daftar dilewati. Di ponsel tiket aktif dan pewaktu tampil paling atas, statistik menjadi baris ringkas.
  - Layanan, loket, dan pengguna menjadi daftar dalam kartu (lingkaran awalan, nomor, atau inisial; chip status; tombol ikon bulat Ubah, Reset password, Hapus dengan label untuk pembaca layar dan tooltip).
  - Laporan: empat kartu statistik (jumlah tiket sebagai sorotan), grafik batang pil per jam (minimal tujuh jam, jam kosong bergaris miring, jam tersibuk paling gelap), gauge setengah lingkaran persentase selesai dengan legenda empat kelompok dan rincian tujuh status, lalu tabel per loket. Grafik digambar dengan atribut SVG karena CSP melarang atribut `style`.
- Tahap 3 desain baru: halaman pengunjung, monitor, layar QR, kiosk, login, dan 404.
  - Pengunjung: kepala berupa kartu putih di panel abu. Halaman daftar membuka dengan kartu sorotan (awalan, nama layanan, jumlah menunggu), lalu dua kartu kecil (estimasi, sedang dipanggil) dan kartu formulir. Halaman tiket memakai kartu sorotan dengan nomor 80 px; saat dipanggil kartu menjadi hijau gelap dengan cincin dan teks loket amber.
  - Monitor dan layar QR: bilah atas dan bilah bawah menjadi kartu putih membulat di atas panel abu. Kartu panggilan utama di monitor menjadi kartu sorotan dengan nomor putih dan nama loket dalam pil putih. Panggilan baru ditandai cincin amber, bukan perubahan latar. Warna per loket tetap.
  - Kiosk: kartu layanan dengan awalan dalam lingkaran sorotan dan tombol panah.
- Langkah "Mulai layani" dihapus atas permintaan pengguna, karena kurang berguna di loket. Operator menekan Selesai langsung setelah memanggil.
  - Aksi `mulai` dihapus dari `aturan.ts`, API operator, dan halaman operator. `selesai` diterima dari `dipanggil` (dan dari `dilayani` untuk tiket lama).
  - Status `dilayani` dan kolom `mulai_dilayani_pada` tetap ada, jadi tidak perlu migrasi dan langkahnya mudah dikembalikan. Saat Selesai, `mulai_dilayani_pada` diisi waktu panggilan terakhir, sehingga estimasi waktu tunggu dan laporan lama layanan tetap jalan tanpa diubah.
  - Lama layanan kini mencakup waktu pengunjung berjalan ke loket setelah dipanggil. Panggilan terakhir dipakai (bukan yang pertama) karena saat itulah pengunjung datang.
- Aksi "Tahan" dihapus atas permintaan pengguna: "Lewati" sudah cukup untuk pengunjung yang tidak datang maupun yang masih ada urusan lain, dan keduanya bisa dipanggil lagi dari daftar dilewati.
  - Aksi `tahan` dihapus dari `aturan.ts`, API operator, dan halaman operator. Kartu pewaktu tinggal dua tombol (Panggil ulang, Lewati), dan kartu daftar ditahan diganti kartu dilewati.
  - Status `ditahan` tetap ada untuk tiket lama, tanpa migrasi. Tiket lama yang ditahan tampil di daftar dilewati dan tetap bisa dipanggil.
  - Akibatnya "Tidak hadir" di laporan (dilewati ÷ (selesai + dilewati)) kini juga mencakup pengunjung yang dilewati karena masih ada urusan, jadi angkanya bukan lagi murni tidak hadir.
- Form pendaftaran diperketat atas permintaan pengguna. Batas ada di satu tempat (`BATAS_NAMA`, `BATAS_HP` di `src/lib/antrian/ambil.ts`) dan dipakai form maupun server.
  - Nama (opsional): 2–50 karakter setelah spasi dirapikan, hanya huruf (semua aksara), spasi, titik, tanda petik, dan tanda hubung, diawali huruf. Angka, simbol, emoji, markup, karakter kontrol, dan karakter tak terlihat ditolak. Ini juga mencegah rumus spreadsheet di ekspor.
  - Nomor HP (opsional, bisa diwajibkan): hanya angka, nomor seluler Indonesia diawali 08, 10–13 digit. Awalan 62 diubah menjadi 0, tanda + ditolak di server. Ini mengandaikan pengunjung memakai nomor Indonesia; nomor luar negeri tidak bisa dipakai.
  - Form menyaring karakter yang tidak boleh saat diketik atau ditempel (+62 812-… menjadi 0812…), memotong panjang setelah disaring, dan memakai `minlength`, `maxlength`, `pattern`, `inputmode="numeric"`. Server tetap memeriksa ulang.
  - `POST /api/tiket` menolak body lebih dari 2 KB (413) sebelum diurai. Pembatasan laju per IP (3 per menit, 10 per jam) tetap berlaku.
- Monitor tanpa tombol Mulai, atas permintaan pengguna. Monitor dan layar QR langsung mencoba layar penuh, dan monitor juga langsung mencoba menyalakan suara, saat halaman dibuka.
  - Browser hanya mengizinkan layar penuh dan suara setelah ada ketukan, kecuali Chrome dijalankan dengan `--kiosk` (layar penuh) dan `--autoplay-policy=no-user-gesture-required` (suara). README memuat perintahnya. Di browser biasa, ketukan atau tombol apa pun yang pertama di layar membukanya.
  - Selama suara masih diblokir, monitor menampilkan pil kecil "Suara belum aktif", agar monitor tidak bisu tanpa ketahuan. Panggilan yang datang selama itu hanya tampil di layar, tidak diputar belakangan.
  - Kiosk tidak diberi layar penuh lewat JavaScript. Kiosk berpindah halaman di setiap langkah, dan setiap perpindahan halaman keluar dari layar penuh, sehingga layar akan berkedip. Mode kiosk Chrome (sudah dianjurkan di README) yang menanganinya.
- Identitas instansi (nama dan logo dari Pengaturan) hanya tampil di layar perangkat: monitor panggilan, layar QR, kiosk, dan tiket cetak kiosk. Atas permintaan pengguna.
  - Sidebar staf selalu menampilkan logo dan tulisan "Gilira" yang lebih besar (28 px) dan berada di tengah. Bilah atas tidak lagi menampilkan nama instansi.
  - Halaman pengunjung lewat ponsel (ambil nomor, status tiket), halaman login, dan judul tab memakai "Gilira". Pengunjung sudah berada di lokasi saat memindai QR, jadi nama tempat tidak diperlukan di sana.
  - Poster QR cetak di menu Pendaftaran menampilkan nama layanan saja.
- Warna utama diganti dari Hijau Hutan ke **Ungu Terong** (aubergine, `primary-600` #8A3068), atas permintaan pengguna: bukan hijau atau biru, punya ciri sendiri, dan teks tetap jelas.
  - Hanya token di `src/styles/global.css` yang berubah; komponen memakai nama token, jadi tidak ada halaman yang diubah. Netral (panel, garis, teks) diberi sedikit rona ungu agar menyatu.
  - Kontras: teks putih di tombol utama 7,8:1, teks `primary-700` di panel 9,1:1, `ink-muted` di panel 6,3:1, amber di kartu gelap 8,8:1. Semua di atas WCAG AA.
  - Warna status tetap (selesai hijau, batal merah, menunggu amber), karena artinya umum dan berbeda jelas dari ungu.
  - Warna loket ketiga di monitor diganti dari ungu ke teal (#0F766E, 5,5:1 dengan putih), agar tidak tertukar dengan kartu panggilan utama yang kini ungu.
  - Logo, logo terang, dan favicon diwarnai ulang dari versi hijau karena `public/logo/Gilira.png` tidak ada di disk. `scripts/warna-logo.ts` sudah memakai warna baru untuk dijalankan lagi bila sumbernya ada. PDF laporan memakai warna yang sama.
- `npm run db:demo` (`scripts/demo.ts`) membuat database demo: data contoh ditambah layanan dan loket ketiga, akun admin dan operator per loket (password acak di `data/akun-demo.txt`, tidak di-commit), layar QR, kiosk, riwayat enam hari, dan antrian hari ini. Data dibuat lewat `ambilTiket` dan `jalankanAksi`, jadi angkanya mengikuti aturan yang sama dengan aplikasi. Acaknya memakai benih tetap agar hasilnya selalu sama. Tanpa `--ganti`, skrip menolak menimpa database yang ada.
  - Screenshot di `docs/screenshots/` diambil dari database demo ini untuk README.
- Tombol Panggil di kartu "Dilewati hari ini" di halaman operator kini hanya ikon (label tetap ada untuk pembaca layar dan sebagai tooltip). Di lebar 1280–1440 px, kartu itu terlalu sempit untuk nama layanan, chip status, dan tombol berlabel, sehingga ketiganya saling menimpa.
- README diringkas atas permintaan pengguna: deskripsi, fitur, keunggulan, screenshot, demo, dan pemasangan di Linux, Windows, dan Docker. Bagian panjang (tabel masalah umum, pemulihan backup langkah demi langkah) dihapus.
  - Windows memakai Task Scheduler bawaan (tugas saat startup sebagai SYSTEM, menjalankan migrasi lalu `npm start`, dan tugas backup harian), bukan NSSM atau pm2, agar tidak perlu mengunduh alat tambahan. Perintah tugas itu diuji dengan build produksi di Windows 11.
- **Demo statis** di `demo/` (`npm run demo:build`, hasil di `dist-demo/`), agar calon pengguna bisa mencoba Gilira kapan saja tanpa server yang menyala 24 jam. Bisa dihosting gratis di Cloudflare Pages.
  - Isinya beranda (fitur, cara kerja, screenshot) dan simulator tiga panel: ponsel pengunjung, operator, dan monitor TV. Monitor juga bisa dibuka di tab sendiri (`/monitor`) dan ikut berubah lewat `BroadcastChannel`.
  - Antrian berjalan di browser (`demo/lib/simulasi.ts`) dan disimpan di `localStorage`. Aturannya memakai modul yang sama dengan server: tabel transisi (`aturan.ts`), format kode dan estimasi (`format.ts`), dan validasi form (`masukan.ts`, dipisah dari `ambil.ts` agar bisa dipakai di browser tanpa impor database). Logika simulasi punya tes sendiri.
  - Tidak ada di demo: login, admin, laporan, kiosk, cetak, dan sinkron antarperangkat. Semua itu butuh server. Aplikasi utama tidak berubah.
  - Konfigurasi terpisah (`astro.demo.config.mjs`, `output: 'static'`, tanpa adapter Node) memakai folder `public/` yang sama, jadi font, logo, dan klip suara ikut.
  - Teks demo ada di `teks.demo`, sesuai aturan satu tempat untuk teks antarmuka.
- Halaman operator: kartu kecil "Dilewati hari ini" diganti tabel selebar halaman di bawah "Antrian menunggu", dengan kolom dan penomoran halaman yang sama (10 per halaman). Daftar dilewati yang panjang tidak lagi menumpuk di kartu sempit. Kolom "Jenis" (Biasa/Prioritas) dihapus karena pilihan prioritas sudah tidak ada.
  - Tiket aktif dan kartu "Sejak dipanggil" kini sama lebar (dua kolom di layar lebar). Isi kartu waktu mendatar: judul di atas, waktu dan tombol Panggil ulang/Lewati sejajar di bawah, seperti kartu statistik. Di ponsel tetap bertumpuk.
- Demo statis dan `scripts/demo.ts` tidak lagi memakai pengunjung prioritas, sama seperti aplikasi. `db:demo -- --ganti` juga menghapus folder `unggahan` milik database lama.
- Demo responsif: ukuran monitor memakai satu satuan `--u` (tinggi layar pada TV, lebar pada layar tegak), monitor mini di ponsel dibuat tegak (3:4), navigasi atas di ponsel hanya menampilkan "Coba demo", dan kolom Nama di tabel operator demo disembunyikan di layar sempit.
- Pembersihan kode mati (dicek dengan `knip` dan skrip pencari teks, ikon, dan kelas CSS):
  - Dihapus: `scripts/warna-logo.ts` (sumbernya, `public/logo/Gilira.png`, sudah tidak ada), `tambahPengaturanMonitor` di repo, ikon `tahan` dan `gerigi`, kelas `.umpan-sukses`, dan delapan teks yang tidak dipakai.
  - Export yang hanya dipakai di file sendiri dijadikan lokal. `JENIS_AKSI` menjadi tipe `JenisAksi` saja.
  - `public/sw.js` tetap: `knip` tidak melihatnya karena dipanggil lewat `register('/sw.js')`.
- Pratinjau link demo (Discord, WhatsApp, X, Facebook, mesin pencari): `demo/components/Meta.astro` memasang meta description, Open Graph, kartu X, `theme-color`, dan canonical di tiap halaman demo, lewat slot `head` baru di `Dasar.astro`. Aplikasi utama tidak memakainya karena halamannya untuk staf dan perangkat di lokasi.
  - Gambar `demo/assets/og.jpg` berukuran 1200×630, berisi logo, slogan, alamat demo, dan screenshot monitor. Formatnya JPEG (65 KB), karena WhatsApp tidak menampilkan thumbnail yang terlalu besar.
  - `site: 'https://gilira.pages.dev'` di `astro.demo.config.mjs`, karena `og:image` harus alamat lengkap. Ganti bila domain demo berubah.

## Dependency

| Paket                                                                                      | Alasan                                                                   |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `astro`, `@astrojs/node`                                                                   | Framework dan server Node standalone sesuai spesifikasi.                 |
| `@astrojs/svelte`, `svelte`                                                                | Island untuk halaman operator dan admin.                                 |
| `tailwindcss`, `@tailwindcss/vite`                                                         | Styling sesuai spesifikasi.                                              |
| `better-sqlite3`, `drizzle-orm`                                                            | Database SQLite dan query bertipe.                                       |
| `drizzle-kit`                                                                              | Membuat file migrasi dari skema.                                         |
| `typescript`, `@types/node`, `@types/better-sqlite3`                                       | Tipe dan type check.                                                     |
| `@astrojs/check`, `svelte-check`                                                           | Type check untuk file `.astro` dan `.svelte`.                            |
| `zod`                                                                                      | Validasi semua masukan di server.                                        |
| `@node-rs/argon2`                                                                          | Hash password staf.                                                      |
| `uqr`                                                                                      | Membuat QR sebagai SVG di server, tanpa dependency lain.                 |
| `pdf-lib`                                                                                  | Membuat file PDF laporan di server tanpa browser atau dependency native. |
| `leaflet`, `@types/leaflet`                                                                | Peta untuk menandai titik batas lokasi, tanpa kunci API atau biaya.      |
| `vitest`                                                                                   | Tes unit dan integrasi.                                                  |
| `@playwright/test`                                                                         | Tes end-to-end lintas halaman di browser sungguhan.                      |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-astro`, `eslint-plugin-svelte` | Lint untuk TS, Astro, dan Svelte.                                        |
| `prettier`, `prettier-plugin-astro`, `prettier-plugin-svelte`                              | Format kode.                                                             |

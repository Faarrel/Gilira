# Gilira

## 1. Peran dan tujuan

Kamu adalah engineer senior full-stack. Bangun **Gilira**, sistem antrian berbasis web yang bisa dipakai untuk berbagai jenis usaha dan instansi, seperti klinik, bank, kantor pemerintahan, bengkel, dan restoran.

Gilira punya empat bagian:
1. **Daftar**: pengunjung mengambil nomor antrian dari ponsel atau layar kiosk.
2. **Monitor**: layar TV di dinding yang menampilkan nomor yang sedang dipanggil, lengkap dengan suara.
3. **Panggil**: halaman operator untuk memanggil dan mengelola antrian.
4. **Admin**: pengaturan layanan, loket, pengguna, tampilan, dan laporan.

Antarmuka berbahasa Indonesia. Kode, nama variabel, dan komentar kode boleh berbahasa Inggris, kecuali nama domain di database yang memakai bahasa Indonesia seperti di bawah.

## 2. Aturan kerja

- Kerjakan **satu tahap per giliran**. Jangan lompat ke tahap berikutnya sebelum tahap sekarang lulus kriteria selesai.
- Sebelum menulis kode di tiap tahap, tulis rencana singkat: file yang akan dibuat atau diubah, dan keputusan penting.
- Jika ada hal yang ambigu dan berisiko mahal untuk diubah nanti, tanyakan dulu. Untuk hal kecil, ambil keputusan paling masuk akal dan catat di `docs/keputusan.md`.
- Gunakan dependency seminimal mungkin. Setiap dependency baru harus punya alasan satu kalimat di `docs/keputusan.md`.
- Ikuti dokumentasi resmi Astro untuk versi yang terpasang. Jangan menebak API dari ingatan. Jika ragu, baca dokumentasinya dulu.
- Tulis tes untuk logika antrian. Jalankan tes dan type check sebelum menyatakan tahap selesai.
- Commit kecil dan sering, dengan pesan yang jelas.
- Jangan menaruh rahasia (kunci, password) di kode. Gunakan environment variable dan sediakan `.env.example`.

## 3. Stack

| Bagian | Pilihan |
|---|---|
| Framework | **Astro** dengan on-demand rendering dan adapter **@astrojs/node** (mode standalone) |
| Bahasa | TypeScript (strict) |
| Database | **SQLite** (`better-sqlite3`) dengan **Drizzle ORM** dan migrasi. Tulis akses data lewat lapisan repository agar nanti bisa pindah ke PostgreSQL |
| Island interaktif | **Svelte** untuk halaman operator dan admin. Halaman daftar dan monitor memakai TypeScript biasa dengan JavaScript seminimal mungkin |
| Styling | Tailwind CSS |
| Validasi | Zod |
| Real-time | **Server-Sent Events (SSE)** lewat API route Astro |
| Suara | Klip audio lokal dan Web Audio API |
| Tes | Vitest untuk unit dan integrasi, Playwright untuk beberapa alur e2e |
| Hash password | argon2 (`@node-rs/argon2`), atau bcrypt jika ada masalah instalasi |

Gunakan API route JSON untuk aksi (bukan Astro Actions), agar mudah diuji dan dipakai ulang oleh klien lain.

Aplikasi berjalan sebagai **satu proses Node** di VPS atau mini PC lokal. Jangan merancang untuk platform serverless.

## 4. Struktur multi-instansi

Dari awal, semua tabel utama punya kolom `instansi_id`. Satu instalasi bisa melayani banyak instansi (tenant). Untuk MVP, antarmuka hanya perlu mendukung **satu instansi**, tetapi kode dan skema harus siap untuk banyak.

Rute memakai slug instansi:

```
/                                  -> redirect ke instansi pertama bila hanya ada satu
/[instansi]/                       daftar (ambil nomor)
/[instansi]/tiket/[kode]           status tiket
/[instansi]/monitor/[token]        layar TV
/[instansi]/masuk                  login staf
/[instansi]/operator               halaman panggil
/[instansi]/admin/...              halaman admin
/api/...                           endpoint JSON dan SSE
```

## 5. Model data

Gunakan nama tabel dan kolom berbahasa Indonesia seperti berikut. Semua tabel punya `id`, `dibuat_pada`, `diubah_pada`.

- **instansi**: `slug` (unik), `nama`, `logo_url`, `warna_utama`, `zona_waktu` (default `Asia/Jakarta`), `waktu_layanan_default_detik` (default 300), `maks_panggil_ulang` (default 3).
- **jam_operasional**: `instansi_id`, `hari` (0 sampai 6), `buka`, `tutup`, `libur` (boolean).
- **pengguna**: `instansi_id`, `nama`, `email` atau `username` (unik per instansi), `hash_password`, `peran` (`admin`, `operator`), `aktif`.
- **sesi**: `pengguna_id`, `hash_id_sesi`, `kedaluwarsa_pada`.
- **layanan**: `instansi_id`, `nama`, `awalan` (satu atau dua huruf, unik per instansi), `kuota_harian` (boleh kosong), `aktif`, `urutan_tampil`.
- **loket**: `instansi_id`, `nama` (misalnya "Loket 1"), `nomor_tampil`, `aktif`.
- **loket_layanan**: relasi banyak ke banyak antara loket dan layanan.
- **tiket**: `instansi_id`, `layanan_id`, `tanggal_antrian` (format `YYYY-MM-DD`, zona waktu instansi), `nomor_urut` (angka), `kode_tampil` (misalnya `A012`), `kode_publik` (token acak 10 karakter untuk URL status), `status`, `prioritas` (0 biasa, 1 prioritas), `nama_pengunjung` (opsional), `no_hp` (opsional), `id_pengunjung` (cookie acak), `loket_id` (kosong sampai dipanggil), `jumlah_dipanggil`, `dipanggil_pada`, `mulai_dilayani_pada`, `selesai_pada`, `catatan`.
  - Batasan unik: (`layanan_id`, `tanggal_antrian`, `nomor_urut`).
  - Status: `menunggu`, `dipanggil`, `dilayani`, `selesai`, `dilewati`, `ditahan`, `dibatalkan`. `dilayani` dan `ditahan` tidak lagi dipakai untuk tiket baru (langkah Mulai layani dan Tahan dihapus), tetapi tetap ada untuk tiket lama.
- **panggilan**: log setiap panggilan (`tiket_id`, `loket_id`, `pengguna_id`, `dipanggil_pada`, `jenis`: `baru` atau `ulang`).
- **perangkat_monitor**: `instansi_id`, `nama`, `token` (acak, panjang), `layanan_ditampilkan` (daftar layanan, kosong berarti semua), `aktif`.
- **pengaturan_monitor**: `instansi_id`, `teks_berjalan`, `tampilkan_riwayat` (jumlah, default 5), `tema`, daftar media samping (gambar atau video).
- **log_audit**: `instansi_id`, `pengguna_id`, `aksi`, `detail` (JSON), `dibuat_pada`.

Nomor urut direset harian **tanpa cron**: nomor dihitung per (`layanan_id`, `tanggal_antrian`). Tanggal selalu dihitung memakai zona waktu instansi, bukan zona server.

## 6. Aturan bisnis

**Mengambil tiket**
- Nomor berikutnya = nomor terbesar hari ini untuk layanan itu + 1. Lakukan di dalam transaksi database.
- Format tampil: awalan + nomor 3 digit, misalnya `A001`. Setelah 999, lanjut 1000 tanpa padding.
- Tolak jika layanan nonaktif, di luar jam operasional, atau kuota harian habis. Beri pesan yang jelas.
- Satu `id_pengunjung` (dan satu `no_hp` jika diisi) hanya boleh punya **satu tiket aktif per layanan**. Status aktif: `menunggu`, `dipanggil`, `dilayani`, `ditahan`.
- Pengunjung boleh membatalkan tiketnya sendiri selama statusnya `menunggu`.

**Urutan panggilan**
- Dalam satu layanan: prioritas (1) lebih dulu, lalu yang paling awal dibuat.
- Operator hanya bisa memanggil tiket dari layanan yang terhubung ke loketnya.
- Operator tidak boleh memanggil tiket baru bila masih punya tiket berstatus `dipanggil` atau `dilayani`. Operator harus menyelesaikan atau melewati tiket itu dulu.

**Panggil berikutnya harus atomik.** Di dalam satu transaksi (`BEGIN IMMEDIATE` pada SQLite):
1. Pilih tiket `menunggu` yang berhak untuk loket ini.
2. Ubah status menjadi `dipanggil`, isi `loket_id`, `dipanggil_pada`, naikkan `jumlah_dipanggil`.
3. Catat di tabel `panggilan`.
4. Setelah commit, baru kirim event real-time.

Tulis tes konkurensi: dua operator memanggil bersamaan tidak boleh mendapat tiket yang sama.

**Aksi operator**
- *Panggil ulang*: naikkan `jumlah_dipanggil`. Jika melewati `maks_panggil_ulang`, tampilkan peringatan dan sarankan "Lewati".
- *Selesai*: langsung dari `dipanggil` (tidak ada langkah "Mulai layani"). Status `selesai`, isi `selesai_pada`, dan isi `mulai_dilayani_pada` dengan `dipanggil_pada` (panggilan terakhir) bila masih kosong. Status `dilayani` hanya tersisa untuk tiket lama.
- *Lewati*: status `dilewati` (pengunjung tidak hadir).
- *Transfer*: pindahkan tiket ke layanan lain. Buat nomor baru di layanan tujuan dan tandai tiket lama `selesai` dengan catatan transfer. Pertahankan prioritas.
- *Panggil nomor tertentu*: boleh untuk tiket `menunggu`, `ditahan`, atau `dilewati`.

**Estimasi waktu tunggu** = rata-rata durasi layanan × jumlah tiket di depan ÷ jumlah loket aktif untuk layanan itu (minimal 1).
- Rata-rata durasi dihitung dari 20 tiket `selesai` terakhir pada layanan itu (`selesai_pada` dikurangi `mulai_dilayani_pada`, yaitu waktu panggilan terakhir).
- Jika data kurang dari 5 tiket, pakai `waktu_layanan_default_detik`.
- Tampilkan sebagai rentang yang dibulatkan, misalnya "sekitar 10 menit".

## 7. Halaman dan fitur

### 7.1 Daftar (`/[instansi]/`)
- Mobile-first. Tanpa login. Tanpa install aplikasi.
- Daftar layanan sebagai kartu besar, masing-masing menampilkan jumlah menunggu dan estimasi waktu tunggu.
- Form singkat: nama dan nomor HP (opsional, bisa diwajibkan lewat pengaturan). Opsi centang "prioritas" bila diaktifkan admin.
- Setelah berhasil, arahkan ke halaman tiket.
- Mode kiosk: parameter `?kiosk=1` menampilkan layout layar sentuh, tombol besar, dan kembali otomatis ke beranda setelah 15 detik. Tombol cetak memakai `window.print()` dengan stylesheet cetak ukuran kertas thermal 58 mm atau 80 mm.
- Simpan `id_pengunjung` di cookie `gilira_pengunjung` (acak, HttpOnly, SameSite=Lax, umur 1 tahun).
- Pembatasan laju (rate limit): maksimal 10 pengambilan tiket per menit per IP.

### 7.2 Status tiket (`/[instansi]/tiket/[kode]`)
- Tampilkan: nomor besar, layanan, status, jumlah tiket di depan, estimasi waktu tunggu, nomor yang sedang dipanggil.
- Perbarui lewat SSE tanpa memuat ulang halaman. Jika SSE gagal, ganti ke polling tiap 10 detik.
- Saat statusnya `dipanggil`: tampilkan loket tujuan dengan jelas, getarkan ponsel bila API getar tersedia, dan ubah judul tab.
- Tombol batal untuk status `menunggu`.
- Jangan tampilkan data pribadi tiket orang lain.

### 7.3 Monitor TV (`/[instansi]/monitor/[token]`)
- Tanpa login. Akses hanya dengan token yang valid dan `aktif`.
- Layout untuk layar 1920x1080. Responsif untuk ukuran lain.
- Bagian utama: nomor yang sedang dipanggil dalam ukuran sangat besar, dengan nama loket. Saat ada panggilan baru, beri animasi singkat dan bunyi.
- Bagian samping: riwayat panggilan terakhir (default 5), jumlah menunggu per layanan, jam, dan area media (gambar atau video bergilir dari pengaturan).
- Teks berjalan di bagian bawah.
- Tanpa tombol "Mulai": halaman langsung mencoba layar penuh dan suara. Bila browser memblokirnya (kebijakan autoplay), ketukan atau tombol apa pun yang pertama membukanya, dan pesan kecil "Suara belum aktif" tampil sampai itu terjadi. Mode kiosk Chrome dengan `--autoplay-policy=no-user-gesture-required` membuatnya langsung aktif.
- Pulihkan status otomatis saat sambungan SSE putus dan tersambung kembali. Tampilkan indikator kecil bila sedang offline.
- Gunakan kontras tinggi dan font besar yang terbaca dari jarak jauh.

### 7.4 Operator (`/[instansi]/operator`)
- Wajib login. Setelah login, operator memilih loket yang aktif.
- Panel utama: tiket aktif (nomor, layanan, timer lama layanan), tombol aksi (Panggil berikutnya, Panggil ulang, Selesai, Lewati, Transfer).
- Panel samping: daftar menunggu per layanan (dengan penanda prioritas) dan daftar dilewati hari ini.
- Pintasan keyboard yang bisa dilihat lewat tombol bantuan. Contoh: `N` panggil berikutnya, `R` panggil ulang, `S` selesai, `L` lewati.
- Tombol dinonaktifkan sesuai status agar tidak ada aksi yang salah.
- Daftar diperbarui real-time lewat SSE.

### 7.5 Admin (`/[instansi]/admin`)
- Hanya peran `admin`.
- **Layanan dan loket**: tambah, ubah, nonaktifkan, atur relasi loket dan layanan.
- **Pengguna**: tambah, ubah peran, reset password, nonaktifkan.
- **Perangkat monitor**: buat token, tampilkan URL dan QR, cabut token.
- **Pengaturan instansi**: nama, logo, warna, zona waktu, jam operasional, aturan wajib nomor HP, prioritas, estimasi default.
- **Pengaturan monitor**: teks berjalan, media samping, jumlah riwayat.
- **QR pendaftaran**: halaman siap cetak berisi QR menuju halaman daftar (per layanan dan umum). Buat SVG di sisi server.
- **Dashboard laporan** dengan filter tanggal dan layanan: jumlah tiket per status, rata-rata waktu tunggu, rata-rata durasi layanan, jam tersibuk, persentase tidak hadir, performa per loket. Sediakan ekspor CSV.
- **Log audit**: daftar aksi penting (login, ubah pengaturan, hapus, reset).

## 8. Real-time dengan SSE

- Endpoint `GET /api/stream` dengan parameter jenis aliran: `monitor` (pakai token), `tiket` (pakai kode publik), `operator` (pakai sesi).
- Respons `text/event-stream` dengan `Cache-Control: no-cache`, dan header `X-Accel-Buffering: no`.
- Kirim komentar heartbeat tiap 25 detik agar proxy tidak memutus koneksi.
- Setiap event punya `id` yang naik terus dan nama event yang jelas: `tiket.dibuat`, `tiket.dipanggil`, `tiket.diperbarui`, `antrian.diubah`, `pengaturan.diubah`.
- Saat klien tersambung (atau tersambung ulang), kirim event `snapshot` berisi status penuh, agar tidak ada data yang hilang selama koneksi putus.
- Bersihkan listener saat klien memutus (`request.signal` abort).
- Buat modul `bus` (berbasis `EventEmitter`) di belakang antarmuka kecil `publish(channel, event)` dan `subscribe(channel, handler)`. Dengan begitu nanti bisa diganti Redis atau Postgres LISTEN/NOTIFY.
- Klien memakai `EventSource` dengan penyambungan ulang otomatis dan backoff.

## 9. Suara panggilan (klip lokal)

Jangan memakai API suara berbayar. Gunakan klip audio yang disimpan di `public/audio/id/`.

Kalimat panggilan, nomor dibaca angka demi angka:
> "Nomor antrian [huruf] [angka] [angka] [angka], silakan menuju loket [angka]."

Contoh: `A012` loket 3 menjadi "nomor antrian, A, nol, satu, dua, silakan menuju, loket, tiga".

Klip yang dibutuhkan (format MP3 atau OGG, mono):
- `nomor-antrian`, `silakan-menuju`, `loket`
- `huruf-a` sampai `huruf-z` (cukup huruf yang dipakai)
- `angka-0` sampai `angka-9`

Aturan implementasi:
- Buat modul `audio-caller` dengan fungsi `panggil({ kode, loket })`.
- Gunakan **Web Audio API** (`AudioContext` dan `decodeAudioData`) agar jeda antar klip rapat dan tepat waktu. Muat semua klip di awal dan simpan buffer-nya.
- Panggilan masuk ke antrian putar. Jika suara masih berjalan, panggilan baru menunggu giliran.
- Buka izin audio saat halaman dimuat (berhasil di mode kiosk dengan autoplay diizinkan) atau pada ketukan pertama di monitor.
- Jika ada klip yang hilang, jatuh kembali ke `speechSynthesis` bahasa Indonesia. Jika itu juga tidak tersedia, tampilkan visual saja dan catat peringatan di konsol.
- Cache semua klip dengan service worker agar monitor tetap bersuara saat internet putus.
- Untuk loket di atas 9, baca angka demi angka juga ("satu nol").
- **Jangan membuat file audio.** Buat folder berisi daftar nama file yang dibutuhkan di `public/audio/id/README.md` beserta panduan perekaman: potong hening di awal dan akhir, samakan volume, mono, 64 kbps. Sediakan file placeholder senyap agar aplikasi tetap berjalan selama klip asli belum ada.

## 10. Keamanan

- Login staf dengan password yang di-hash. Sesi disimpan di database. Cookie `HttpOnly`, `SameSite=Lax`, `Secure` di produksi, kedaluwarsa 12 jam dengan perpanjangan saat aktif.
- Middleware (`src/middleware.ts`) melindungi `/admin`, `/operator`, dan API terkait. Periksa peran di server, bukan hanya di antarmuka.
- Lindungi dari CSRF: gunakan pengaturan keamanan origin bawaan Astro, dan periksa header `Origin` untuk request yang mengubah data.
- Validasi semua input dengan Zod di sisi server.
- Token monitor dan kode publik tiket harus acak dan tidak berurutan (minimal 128 bit untuk token monitor).
- Rate limit untuk login (5 percobaan per menit per IP dan per akun) dan pengambilan tiket.
- Jangan mencatat nomor HP atau data pribadi di log aplikasi. Di log audit, simpan versi yang dimasking.
- Setel header keamanan dasar (CSP yang wajar, `X-Content-Type-Options`, `Referrer-Policy`).
- Buat skrip untuk membuat admin pertama dari command line, bukan akun bawaan dengan password tetap.

## 11. Tampilan dan aksesibilitas

- Bahasa Indonesia untuk semua teks antarmuka. Simpan teks di satu tempat agar mudah diterjemahkan nanti.
- Warna utama dan logo instansi dipakai di halaman publik dan monitor.
- Kontras warna memenuhi WCAG AA. Ukuran target sentuh minimal 44 px.
- Halaman daftar dan tiket harus bisa dipakai dengan pembaca layar (label, `aria-live` untuk perubahan status).
- Tampilan sederhana dan bersih. Hindari dekorasi yang tidak perlu.

## 12. Struktur folder

```
src/
  pages/
    index.astro
    [instansi]/
      index.astro
      masuk.astro
      tiket/[kode].astro
      monitor/[token].astro
      operator/index.astro
      admin/...
    api/...
  components/
  lib/
    db/          (skema Drizzle, migrasi, repository)
    antrian/     (logika bisnis: ambil tiket, panggil, estimasi)
    auth/
    bus/         (publish dan subscribe)
    audio/       (audio-caller)
    waktu.ts     (fungsi tanggal per zona waktu)
  middleware.ts
public/
  audio/id/
  sw.js
docs/
  keputusan.md
tests/
```

Letakkan seluruh logika antrian di `src/lib/antrian/` sebagai fungsi murni atau fungsi yang menerima koneksi database. Halaman dan API hanya memanggilnya. Dengan begitu logika bisa diuji tanpa server.

## 13. Tahapan dan kriteria selesai

**Tahap 0: Fondasi**
- Inisialisasi Astro, TypeScript strict, adapter Node, Tailwind, Svelte, Vitest, lint, format.
- Skema Drizzle awal dan migrasi. Seed data contoh (satu instansi, dua layanan, dua loket).
- Selesai bila: `npm run dev`, `npm run build`, `npm test`, dan type check berjalan tanpa error.

**Tahap 1: Auth dan struktur dasar**
- Login, sesi, peran, middleware, skrip pembuatan admin pertama.
- Selesai bila: halaman admin dan operator tertutup untuk yang belum login, dan tes peran lulus.

**Tahap 2: Daftar dan status tiket**
- Logika ambil tiket, aturan kuota dan jam, satu tiket aktif per pengunjung, halaman daftar, halaman tiket, batal.
- Selesai bila: tes unit untuk penomoran harian, kuota, dan batasan tiket aktif lulus.

**Tahap 3: Operator**
- Semua aksi operator dengan transaksi atomik, daftar menunggu dan dilewati.
- Selesai bila: tes konkurensi lulus dan semua transisi status yang tidak sah ditolak.

**Tahap 4: Real-time dan monitor**
- Bus event, endpoint SSE, snapshot, halaman monitor, penyambungan ulang.
- Selesai bila: pemanggilan dari operator muncul di monitor dan halaman tiket dalam waktu kurang dari 1 detik, dan pulih sendiri setelah koneksi diputus.

**Tahap 5: Suara**
- Modul `audio-caller`, antrian putar, fallback, service worker, panduan perekaman.
- Selesai bila: panggilan berurutan tidak saling menimpa dan tetap berbunyi saat offline (dengan klip placeholder atau asli).

**Tahap 6: Admin**
- Kelola layanan, loket, pengguna, perangkat monitor, pengaturan, QR, log audit.
- Selesai bila: semua pengaturan terbaca langsung oleh halaman publik dan monitor tanpa restart.

**Tahap 7: Laporan dan penyempurnaan**
- Dashboard statistik, ekspor CSV, estimasi waktu tunggu, mode kiosk dan cetak, aksesibilitas.
- Selesai bila: angka di laporan cocok dengan data tes yang dihitung manual.

**Tahap 8: Penerapan (deployment)**
- Dockerfile dan contoh `docker-compose`, contoh unit systemd, konfigurasi reverse proxy (matikan buffering untuk SSE), skrip backup SQLite, dokumentasi pemasangan di `README.md`.
- Selesai bila: aplikasi berjalan dari build produksi di mesin bersih mengikuti README saja.

**Setelah MVP (jangan dikerjakan kecuali diminta)**: notifikasi web push dan WhatsApp, survei kepuasan, antarmuka multi-instansi, jadwal booking, integrasi printer thermal langsung, API publik dan webhook, dukungan bahasa lain.

## 14. Pengujian minimum

- Unit: penomoran harian per zona waktu, format kode, estimasi waktu tunggu, transisi status, aturan prioritas.
- Integrasi: panggil berikutnya bersamaan oleh dua operator, transfer tiket, batas panggil ulang.
- E2E (Playwright): ambil tiket, operator memanggil, monitor menampilkan nomor, tiket berubah status.
- Pastikan tes tanggal memakai zona waktu instansi, termasuk kasus mendekati tengah malam.

## 15. Cara melaporkan hasil tiap tahap

Setelah menyelesaikan satu tahap, tulis laporan pendek:
1. Apa yang sudah jadi.
2. Keputusan yang diambil (rujuk `docs/keputusan.md`).
3. Hasil tes dan perintah untuk menjalankannya.
4. Hal yang belum beres atau perlu keputusan saya.
5. Usulan langkah berikutnya.

Gunakan kalimat singkat, aktif, dan jelas. Jangan mengulang isi kode di laporan.

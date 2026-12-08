<p align="center">
  <img src="public/logo/gilira.webp" alt="Logo Gilira" width="96" />
</p>

<h1 align="center">Gilira</h1>

<p align="center">
  Sistem antrian berbasis web untuk klinik, bank, kantor pelayanan, bengkel, restoran, dan sejenisnya.<br />
  Pengunjung ambil nomor dari ponsel atau kiosk, monitor TV memanggil dengan suara, petugas melayani dari browser.
</p>

<p align="center">
  <img src="docs/screenshots/monitor.png" alt="Monitor TV Gilira menampilkan nomor yang sedang dipanggil" width="880" />
</p>

## Fitur utama

- **Ambil nomor tanpa aplikasi.** Pengunjung memindai QR atau membuka tautan, lalu mendapat nomor dan halaman status yang diperbarui langsung (jumlah di depan, perkiraan waktu tunggu, getar saat dipanggil).
- **Monitor TV dengan suara.** Nomor dibacakan dari klip suara lokal ("nomor antrian A, nol, satu, dua, silakan menuju loket tiga"), tetap bersuara saat internet putus, dan pulih sendiri saat koneksi tersambung lagi.
- **Halaman operator real-time.** Panggil berikutnya, panggil ulang, selesai, lewati, dan panggil nomor tertentu. Dua operator yang memanggil bersamaan tidak akan mendapat tiket yang sama.
- **Kiosk layar sentuh dan cetak tiket** untuk printer thermal 58 mm atau 80 mm.
- **Layar QR berganti** tiap 30 detik, opsional wajib dipindai, agar nomor tidak bisa diambil dari rumah lewat tautan yang dibagikan. Ada juga batas lokasi pendaftaran.
- **Admin lengkap.** Layanan dan loket, pengguna, perangkat (monitor, layar QR, kiosk), jam operasional, buka/tutup pendaftaran, laporan dengan unduhan PDF, dan log audit.
- **Aman secara bawaan.** Password di-hash dengan argon2, sesi di database, perlindungan CSRF, pembatasan laju, validasi semua masukan, dan nomor HP disamarkan di log.
- **Ringan.** Satu proses Node.js dan satu file SQLite. Cukup VPS kecil atau mini PC di kantor.

## Tampilan

Semua tangkapan layar diambil dari database demo (`npm run db:demo`) pada ukuran 1440×900.

|                                              **Ambil nomor dan status tiket di ponsel**                                               |                                                               **Kiosk layar sentuh**                                                               |
| :-----------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------: |
|            <img src="docs/screenshots/pengunjung.png" alt="Halaman ambil nomor dan status tiket di ponsel" width="440" />             |                        <img src="docs/screenshots/kiosk.png" alt="Kiosk layar sentuh untuk memilih layanan" width="440" />                         |
|                                                         **Monitor panggilan**                                                         |                                                              **Layar QR pendaftaran**                                                              |
|         <img src="docs/screenshots/monitor.png" alt="Monitor panggilan dengan nomor besar dan kartu per loket" width="440" />         |                         <img src="docs/screenshots/layar-qr.png" alt="Layar QR yang berganti tiap 30 detik" width="440" />                         |
|                                                         **Halaman operator**                                                          |                                                                    **Laporan**                                                                     |
| <img src="docs/screenshots/operator.png" alt="Halaman operator: statistik, tiket aktif, pewaktu, dan daftar menunggu" width="440" />  | <img src="docs/screenshots/admin-laporan.png" alt="Laporan: jumlah tiket, waktu tunggu, grafik per jam, status, dan performa loket" width="440" /> |
|                                                          **Layanan & loket**                                                          |                                                                    **Pengguna**                                                                    |
|                    <img src="docs/screenshots/admin-layanan.png" alt="Pengaturan layanan dan loket" width="440" />                    |                         <img src="docs/screenshots/admin-pengguna.png" alt="Kelola akun operator dan admin" width="440" />                         |
|                                                            **Pendaftaran**                                                            |                                                              **Pengaturan instansi**                                                               |
| <img src="docs/screenshots/admin-pendaftaran.png" alt="Buka atau tutup pendaftaran, wajib pindai QR, dan batas lokasi" width="440" /> |                    <img src="docs/screenshots/admin-pengaturan.png" alt="Identitas instansi dan jam operasional" width="440" />                    |

## Teknologi

[Astro](https://astro.build) (on-demand rendering, adapter Node) · TypeScript strict · [Svelte](https://svelte.dev) untuk halaman operator · Tailwind CSS · SQLite dengan [Drizzle ORM](https://orm.drizzle.team) · Zod · Server-Sent Events · Web Audio API · Vitest dan Playwright.

## Coba demo di komputer sendiri

Butuh **Node.js 24** atau lebih baru.

```sh
git clone https://github.com/Faarrel/Gilira.git gilira
cd gilira
npm ci
npm run db:demo
npm run dev
```

`db:demo` membuat database berisi "Klinik Contoh" dengan tiga layanan, tiga loket, akun admin dan operator, monitor, layar QR, kiosk, riwayat tiket seminggu, dan antrian yang sedang berjalan hari ini. Pendaftaran dibuka manual, jadi demo bisa dicoba kapan saja. Skrip mencetak alamat monitor, layar QR, dan kiosk. Password akun demo (dibuat acak) tersimpan di `data/akun-demo.txt`.

Buka http://localhost:4321/login untuk masuk sebagai `admin` atau `operator1` sampai `operator3`. Halaman ambil nomor ada di http://localhost:4321/pendaftaran, `/farmasi`, dan `/poli-umum`.

Untuk membuat ulang database demo dari awal: `npm run db:demo -- --ganti`. Perintah ini menghapus database yang ada.

Untuk mulai dari database kosong tanpa data demo:

```sh
cp .env.example .env
npm run db:migrate
npm run buat-admin -- --instansi contoh --nama-instansi "Klinik Contoh" --username admin --nama "Admin"
npm run dev
```

## Pemasangan di server Linux (systemd)

Langkah di bawah memakai Debian atau Ubuntu dan folder `/opt/gilira`. Jalankan sebagai root, atau tambahkan `sudo`.

### 1. Pasang Node.js 24 dan Git

Pakai paket resmi dari https://nodejs.org/en/download (pilih Linux dan "Package Manager"). Setelah itu pastikan:

```sh
node -v    # v24.x atau lebih baru
which node # /usr/bin/node; kalau berbeda, sesuaikan path di deploy/*.service
```

### 2. Ambil kode dan buat build produksi

```sh
useradd --system --home /opt/gilira --shell /usr/sbin/nologin gilira
git clone https://github.com/Faarrel/Gilira.git /opt/gilira
chown -R gilira:gilira /opt/gilira
cd /opt/gilira
sudo -u gilira npm ci
sudo -u gilira npm run build
```

### 3. Isi pengaturan

```sh
sudo -u gilira cp .env.example .env
sudo -u gilira nano .env
chmod 600 .env
```

Isian penting:

| Variabel                      | Isi                                                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_PATH`               | Biarkan `./data/gilira.db`.                                                                                                                                                                             |
| `HOST`, `PORT`                | `127.0.0.1` dan `4321` bila memakai reverse proxy di mesin yang sama. `0.0.0.0` bila TV dan loket membuka server ini langsung dari jaringan lokal.                                                      |
| `TRUST_PROXY`                 | `1` hanya bila berada di belakang reverse proxy sendiri. Tanpa proxy, biarkan kosong.                                                                                                                   |
| `COOKIE_SECURE`               | Biarkan kosong bila memakai HTTPS. Isi `0` hanya untuk jaringan lokal tanpa HTTPS (`http://192.168.x.x:4321`). Tanpa itu, login akan gagal. Cookie sesi bisa disadap di jaringan itu.                   |
| `ALAMAT_PUBLIK`               | Alamat yang dicetak di QR, misalnya `https://antrian.klinik.id`. Wajib bila memakai reverse proxy.                                                                                                      |
| `IP_KIOSK`                    | IP Wi-Fi tamu yang dipakai banyak pengunjung, dipisah koma. Kiosk tidak perlu didaftarkan di sini karena memakai token. Pengambilan nomor dari IP lain dibatasi 3 per menit dan 10 per jam (anti-spam). |
| `BACKUP_DIR`, `BACKUP_SIMPAN` | Folder backup dan jumlah backup yang disimpan (bawaan `./data/backup` dan 14).                                                                                                                          |

### 4. Siapkan database dan admin pertama

```sh
sudo -u gilira npm run db:migrate
sudo -u gilira npm run buat-admin -- --instansi klinik-sehat --nama-instansi "Klinik Sehat" \
  --username admin --nama "Nama Anda"
```

Password diminta tanpa ditampilkan. Untuk pemasangan otomatis tanpa terminal, isi password lewat variabel `GILIRA_PASSWORD`, jangan sebagai argumen. Slug instansi (`klinik-sehat`) menjadi bagian alamat dan tidak bisa diubah dari halaman admin.

Jangan menjalankan `db:seed` atau `db:demo` di server produksi.

### 5. Coba jalankan

```sh
sudo -u gilira npm start
```

Buka `http://<server>:4321` (bila `HOST=0.0.0.0`) atau lewat reverse proxy. Hentikan dengan Ctrl+C.

### 6. Jalankan sebagai layanan

```sh
cp deploy/gilira.service deploy/gilira-backup.service deploy/gilira-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now gilira gilira-backup.timer
systemctl status gilira
journalctl -u gilira -f      # log
```

Migrasi database dijalankan otomatis setiap kali layanan dimulai. Backup berjalan setiap malam pukul 23.30.

### 7. Reverse proxy dan HTTPS

Pilih salah satu.

**Caddy** (paling sederhana, sertifikat HTTPS diurus otomatis): salin `deploy/Caddyfile` ke `/etc/caddy/Caddyfile`, ganti `antrian.contoh.id` dengan domain Anda, lalu `systemctl reload caddy`.

**nginx**: salin `deploy/nginx.conf` ke `/etc/nginx/sites-available/gilira`, ganti domain dan path sertifikat (misalnya dari certbot), aktifkan, lalu `nginx -t && systemctl reload nginx`.

Untuk kedua proxy:

- Monitor, operator, dan halaman tiket memakai Server-Sent Events di `/api/stream`. **Buffering harus mati** untuk jalur itu. Konfigurasi contoh sudah mengaturnya, dan Gilira juga mengirim `X-Accel-Buffering: no`. Kalau monitor baru berubah setelah beberapa detik atau hanya setelah dimuat ulang, periksa bagian ini dulu.
- Header `Host` asli harus diteruskan. Gilira menolak perubahan data yang `Origin`-nya tidak cocok dengan `Host`.
- Isi `TRUST_PROXY=1` dan `ALAMAT_PUBLIK` di `.env`, lalu `systemctl restart gilira`.

## Pemasangan dengan Docker

```sh
git clone https://github.com/Faarrel/Gilira.git gilira && cd gilira
nano docker-compose.yml      # ALAMAT_PUBLIK, port, TRUST_PROXY
docker compose up -d --build
docker compose exec gilira node scripts/buat-admin.ts --instansi klinik-sehat \
  --nama-instansi "Klinik Sehat" --username admin --nama "Nama Anda"
```

Database dan backup tersimpan di volume `gilira-data`. Migrasi dijalankan otomatis setiap kali container dimulai. Backup manual: `docker compose exec gilira node scripts/backup.ts`. Untuk backup harian, jadwalkan perintah itu di cron mesin host.

Contoh compose memakai port `127.0.0.1:4321`, jadi hanya bisa dibuka lewat reverse proxy di mesin yang sama (lihat bagian 7). Untuk jaringan lokal tanpa proxy, ganti port menjadi `"4321:4321"`, hapus `TRUST_PROXY`, dan isi `COOKIE_SECURE: '0'`.

## Setelah terpasang

1. Masuk di `https://<domain>/login` dengan akun admin.
2. **Layanan & loket**: tambah layanan (awalan 1–2 huruf, misalnya A), tambah loket, lalu centang layanan yang dilayani tiap loket.
3. **Pengguna**: buat akun operator untuk petugas loket dan pilih loketnya. Satu akun hanya memanggil dari satu loket; operator tidak bisa berganti loket sendiri.
4. **Pengaturan**: nama, logo untuk monitor (diunggah, otomatis diubah ke WebP), zona waktu, dan jam operasional. Nama dan logo instansi hanya tampil di layar perangkat (monitor, layar QR, kiosk, dan tiket cetak kiosk); halaman lain memakai brand Gilira.
5. **Pendaftaran**: semua aturan cara pengunjung mengambil nomor.
   - Buka atau tutup pendaftaran (ikut jam operasional, buka sekarang, atau tutup sekarang).
   - **Wajib pindai QR berganti**: saklar yang langsung tersimpan. Saat menyala, nomor hanya bisa diambil setelah memindai layar QR (lihat Perangkat); tautan yang dibagikan dan QR cetak tidak berlaku. Halaman layanan yang sedang terbuka ikut terkunci seketika.
   - **Batas lokasi pendaftaran**: klik tempat pendaftaran di peta (atau tekan "Pakai lokasi perangkat ini"), atur radius (minimal 50 m), lalu simpan. Butuh HTTPS.
   - QR cetak per layanan dan alamat untuk petugas.
6. **Perangkat**: monitor panggilan, layar QR pendaftaran, dan kiosk, masing-masing dengan token rahasia. Buka alamat monitor di browser TV. Tidak ada tombol Mulai: dalam mode kiosk Chrome (lihat di bawah) layar penuh dan suara langsung aktif; di browser biasa, ketuk layar sekali. Layar QR menampilkan 1–4 layanan dan berganti tiap 30 detik. Kalau token bocor, cabut lalu buat yang baru.

Di semua halaman admin, tombol **Simpan** baru aktif setelah ada yang diubah, dan hasil simpan muncul sebagai notifikasi kecil di kanan atas.

### Daftar alamat

| Alamat             | Untuk                                                         |
| ------------------ | ------------------------------------------------------------- |
| `/<layanan>`       | Ambil nomor untuk satu layanan, misalnya `/bpjs`              |
| `/ticket/<kode>`   | Status tiket pengunjung (dibuka otomatis setelah ambil nomor) |
| `/monitor/<token>` | Layar TV. Token rahasia, dibuat di menu Perangkat             |
| `/qr/<token>`      | Layar QR berganti. Token rahasia, dibuat di menu Perangkat    |
| `/kiosk/<token>`   | Kiosk layar sentuh. Token rahasia, dibuat di menu Perangkat   |
| `/login`           | Login petugas                                                 |
| `/operator`        | Halaman panggil untuk operator                                |
| `/admin`           | Halaman admin                                                 |

Alamat layanan (`bpjs`) dibuat dari nama layanan dan bisa diubah di Layanan & loket. Mengganti nama layanan tidak mengubah alamatnya, jadi QR yang sudah dicetak tetap berlaku.

**Monitor dan layar QR tanpa ketukan**: browser memblokir layar penuh dan suara sampai layar disentuh, kecuali dijalankan dalam mode kiosk. Jalankan Chrome atau Chromium seperti ini agar halaman langsung tampil penuh dan monitor langsung bersuara:

```sh
chromium --kiosk --autoplay-policy=no-user-gesture-required "https://antrian.contoh.id/monitor/<token>"
chromium --kiosk "https://antrian.contoh.id/qr/<token>"
```

Di browser biasa, monitor menampilkan pesan kecil "Suara belum aktif" sampai layar diketuk sekali.

**Suara**: klip di `public/audio/id/` masih placeholder senyap. Rekam suara asli dengan panduan di [public/audio/id/README.md](public/audio/id/README.md). Selama klip asli belum ada, monitor memakai suara bahasa Indonesia bawaan browser, kalau tersedia.

### Kiosk layar sentuh

Hanya admin yang bisa membuat kiosk: buka menu **Perangkat**, tekan **Tambah kiosk**, lalu pilih 1–4 layanan. Kiosk dengan satu layanan langsung membuka formulirnya; dengan beberapa layanan, pengunjung memilih dulu. Buka alamat `/kiosk/<token>` di layar sentuh. Untuk printer thermal 58 mm, tambahkan `?kertas=58`. Mode kiosk hanya aktif dengan token itu, jadi pengunjung tidak bisa menyalakannya sendiri dari ponsel. Kiosk tidak terkena batas per IP, wajib pindai QR, maupun batas lokasi. Agar tiket langsung tercetak tanpa dialog, jalankan Chrome atau Chromium dalam mode kiosk dengan printer thermal sebagai printer bawaan:

```sh
chromium --kiosk --kiosk-printing "https://antrian.contoh.id/kiosk/<token>"
```

## Backup dan pemulihan

- Backup manual: `sudo -u gilira npm run backup`. Backup diambil saat aplikasi berjalan, diperiksa keutuhannya, lalu disimpan sebagai `data/backup/gilira-<tanggal>-<jam>.db` (waktu UTC). Hanya `BACKUP_SIMPAN` backup terbaru yang disimpan.
- Logo yang diunggah ada di folder `data/unggahan/`, di luar file database. Ikut sertakan folder itu saat menyalin backup.
- Backup ada di disk yang sama dengan database. **Salin juga ke tempat lain** secara berkala (rsync, penyimpanan awan, atau disk eksternal).
- Pemulihan:

  ```sh
  systemctl stop gilira
  cd /opt/gilira/data
  mv gilira.db gilira.db.rusak; rm -f gilira.db-wal gilira.db-shm
  cp backup/gilira-20261207-163000.db gilira.db && chown gilira:gilira gilira.db
  systemctl start gilira
  ```

## Memperbarui Gilira

```sh
sudo -u gilira npm run backup
cd /opt/gilira
sudo -u gilira git pull
sudo -u gilira npm ci
sudo -u gilira npm run build
systemctl restart gilira     # migrasi berjalan otomatis
```

Dengan Docker: `git pull && docker compose up -d --build`.

## Masalah umum

| Gejala                                                      | Penyebab dan solusi                                                                                                                                                     |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login berhasil tetapi kembali ke halaman masuk              | Dibuka lewat HTTP tanpa HTTPS. Pasang HTTPS, atau isi `COOKIE_SECURE=0` untuk jaringan lokal.                                                                           |
| "Permintaan ditolak: asal tidak dikenal"                    | Reverse proxy tidak meneruskan header `Host` asli. Pakai konfigurasi di `deploy/`.                                                                                      |
| Monitor atau tiket terlambat berubah, atau "Terputus" terus | Buffering proxy untuk `/api/stream` belum mati, atau timeout proxy terlalu pendek.                                                                                      |
| QR berisi alamat `localhost` atau `http://`                 | Isi `ALAMAT_PUBLIK` lalu restart.                                                                                                                                       |
| Monitor tidak bersuara                                      | Pesan "Suara belum aktif" tampil (ketuk layar atau pakai mode kiosk), klip masih placeholder, atau browser TV tidak punya suara bahasa Indonesia. Lihat konsol browser. |
| Pengunjung tidak bisa mengambil nomor                       | Di luar jam operasional, kuota habis, atau layanan nonaktif. Periksa halaman Pengaturan dan Layanan.                                                                    |

## Pengembangan

```sh
npm run dev        # server pengembangan
npm test           # tes unit dan integrasi (Vitest)
npm run check      # type check
npm run lint       # ESLint dan Prettier
npx playwright install chromium   # sekali saja, sekitar 750 MB
npm run test:e2e   # tes end-to-end di build produksi
```

Keputusan desain dan alasan setiap dependency dicatat di [docs/keputusan.md](docs/keputusan.md).

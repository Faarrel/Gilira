<p align="center">
  <img src="public/logo/gilira.webp" alt="Logo Gilira" width="96" />
</p>

<h1 align="center">Gilira</h1>

<p align="center">
  Sistem antrian berbasis web untuk klinik, bank, kantor pelayanan, bengkel, restoran, dan sejenisnya.
</p>

<p align="center">
  <a href="https://gilira.pages.dev/"><strong>Coba demo online</strong></a> · <a href="https://gilira.pages.dev/coba/">Simulator</a>
</p>

<p align="center">
  <img src="docs/screenshots/monitor.png" alt="Monitor TV Gilira menampilkan nomor yang sedang dipanggil" width="880" />
</p>

## Tentang Gilira

Gilira menggantikan mesin tiket dan papan nomor dengan peramban (browser) biasa. Tidak perlu aplikasi khusus atau perangkat mahal: cukup satu server kecil, TV, dan ponsel atau komputer yang sudah ada.

Alurnya sederhana:

1. **Pengunjung** memindai QR atau memakai kiosk, lalu mendapat nomor antrian dan halaman status di ponselnya.
2. **Petugas loket** menekan "Panggil berikutnya" di halaman operator.
3. **Monitor TV** langsung menampilkan dan membacakan nomor itu, dan ponsel pengunjung ikut diperbarui.
4. **Admin** mengatur layanan, loket, petugas, perangkat, dan melihat laporan.

## Fitur utama

| Bagian         | Fitur                                                                                                                                                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pengunjung** | Ambil nomor dari ponsel tanpa login atau aplikasi. Halaman status menampilkan jumlah antrian di depan, perkiraan waktu tunggu, dan nomor yang sedang dipanggil. Ponsel bergetar saat nomornya dipanggil. Bisa membatalkan nomor sendiri. |
| **Kiosk**      | Layar sentuh untuk mengambil nomor dan mencetak tiket di printer thermal 58 mm atau 80 mm.                                                                                                                                               |
| **Monitor TV** | Nomor besar yang terbaca dari jauh, kartu berwarna untuk tiap loket, jam, dan teks berjalan. Nomor dibacakan dengan suara: "nomor antrian A, nol, satu, dua, silakan menuju loket tiga".                                                 |
| **Layar QR**   | QR pendaftaran yang berganti tiap 30 detik di pintu masuk.                                                                                                                                                                               |
| **Operator**   | Panggil berikutnya, panggil ulang, selesai, lewati dan panggil nomor tertentu. Daftar menunggu dan dilewati diperbarui langsung.                                                                                                         |
| **Admin**      | Layanan dan loket, akun petugas, perangkat (monitor, layar QR, kiosk), jam operasional, buka atau tutup pendaftaran, logo dan nama instansi, laporan dengan unduhan PDF, dan log audit.                                                  |

## Keunggulan

- **Real-time di bawah 1 detik.** Panggilan dari operator langsung muncul di monitor dan ponsel pengunjung lewat Server-Sent Events, dan tersambung ulang sendiri bila jaringan putus.
- **Tidak ada nomor ganda.** Penomoran dan pemanggilan berjalan dalam transaksi database, jadi dua operator yang menekan tombol bersamaan tidak akan memanggil tiket yang sama. Nomor direset tiap hari sesuai zona waktu instansi.
- **Suara tetap jalan saat offline.** Klip suara lokal disimpan service worker. Bila klip belum ada, suara bahasa Indonesia bawaan browser dipakai.
- **Antrian tidak bisa dititip dari rumah.** Opsi wajib pindai QR yang berganti dan batas lokasi pendaftaran.
- **Perkiraan waktu tunggu** dari rata-rata lama layanan 20 tiket terakhir dan jumlah loket aktif.
- **Aman secara bawaan.** Password di-hash dengan argon2, sesi di database, perlindungan CSRF, pembatasan laju, validasi semua masukan, dan nomor HP disamarkan di log.
- **Ringan.** Satu proses Node.js dan satu file SQLite. Cukup VPS kecil, mini PC, atau komputer kantor, baik Linux maupun Windows.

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

## Coba demo

**Demo online: [gilira.pages.dev](https://gilira.pages.dev/)**. Versi statis yang berjalan sepenuhnya di browser, tanpa server. Ambil nomor di ponsel, panggil dari loket, dan lihat monitor menampilkan serta membacakan nomornya. Login, admin, laporan, dan kiosk hanya ada di aplikasi lengkap.

Demo ini dihosting gratis di Cloudflare Pages: proyek Pages yang terhubung ke repositori ini, framework preset `None`, build command `npm run demo:build`, output `dist-demo`, dan variabel `NODE_VERSION` = `24`. Setiap push ke `main` membangunnya ulang. Jalankan secara lokal dengan `npm run demo:dev`.

**Aplikasi lengkap di komputer sendiri:** butuh [Node.js 24](https://nodejs.org) atau lebih baru dan Git.

```sh
git clone https://github.com/Faarrel/Gilira.git
cd Gilira
npm ci
npm run db:demo
npm run dev
```

Buka http://localhost:4321/login. Akun demo (`admin`, `operator1` sampai `operator3`) beserta password acaknya ada di `data/akun-demo.txt`. Alamat monitor, layar QR, dan kiosk dicetak di terminal. Halaman ambil nomor: `/pendaftaran`, `/farmasi`, `/poli-umum`.

## Pemasangan di server

### Kebutuhan

- Linux 64-bit atau Windows 64-bit (Windows 10/11 atau Windows Server).
- Node.js 24 atau lebih baru, dan Git. Tidak perlu compiler.
- RAM sekitar 256 MB dan disk 500 MB.
- Untuk akses dari internet: domain dan HTTPS (Caddy atau nginx sebagai reverse proxy).

### Pengaturan `.env`

Salin `.env.example` menjadi `.env`, lalu isi yang perlu:

| Variabel        | Isi                                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `HOST`, `PORT`  | `127.0.0.1` dan `4321` bila memakai reverse proxy. `0.0.0.0` bila TV dan loket membuka server langsung lewat jaringan lokal. |
| `ALAMAT_PUBLIK` | Alamat yang dicetak di QR, misalnya `https://antrian.klinik.id`.                                                             |
| `TRUST_PROXY`   | `1` bila berada di belakang reverse proxy sendiri.                                                                           |
| `COOKIE_SECURE` | `0` hanya untuk jaringan lokal tanpa HTTPS. Tanpa itu login gagal di `http://`.                                              |
| `IP_KIOSK`      | IP Wi-Fi tamu yang dipakai banyak pengunjung, agar tidak terkena batas 3 nomor per menit per IP.                             |

### Linux (systemd)

Contoh untuk Debian atau Ubuntu di folder `/opt/gilira`, dijalankan sebagai root:

```sh
useradd --system --home /opt/gilira --shell /usr/sbin/nologin gilira
git clone https://github.com/Faarrel/Gilira.git /opt/gilira
chown -R gilira:gilira /opt/gilira && cd /opt/gilira
sudo -u gilira npm ci
sudo -u gilira npm run build
sudo -u gilira cp .env.example .env && sudo -u gilira nano .env && chmod 600 .env
sudo -u gilira npm run db:migrate
sudo -u gilira npm run buat-admin -- --instansi klinik-sehat --nama-instansi "Klinik Sehat" --username admin --nama "Nama Anda"

cp deploy/gilira.service deploy/gilira-backup.service deploy/gilira-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now gilira gilira-backup.timer
```

Layanan berjalan otomatis saat server menyala, menjalankan migrasi database setiap kali dimulai, dan membuat backup tiap malam pukul 23.30. Log: `journalctl -u gilira -f`.

### Windows

Pasang [Node.js 24 LTS](https://nodejs.org) dan [Git for Windows](https://git-scm.com/download/win), lalu buka **PowerShell sebagai Administrator**:

```powershell
git clone https://github.com/Faarrel/Gilira.git C:\gilira
cd C:\gilira
npm ci
npm run build
copy .env.example .env
notepad .env
npm run db:migrate
npm run buat-admin -- --instansi klinik-sehat --nama-instansi "Klinik Sehat" --username admin --nama "Nama Anda"
```

Coba jalankan dengan `npm start`, buka `http://localhost:4321`, lalu hentikan dengan Ctrl+C. Agar Gilira berjalan otomatis saat Windows menyala dan backup dibuat tiap malam, daftarkan dua tugas terjadwal:

```powershell
$atur = New-ScheduledTaskSettingsSet -ExecutionTimeLimit 0 -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
$jalan = New-ScheduledTaskAction -Execute "cmd.exe" -Argument '/c "npm run db:migrate && npm start"' -WorkingDirectory "C:\gilira"
Register-ScheduledTask -TaskName "Gilira" -Action $jalan -Trigger (New-ScheduledTaskTrigger -AtStartup) -Settings $atur -User "SYSTEM" -RunLevel Highest
$backup = New-ScheduledTaskAction -Execute "cmd.exe" -Argument '/c "npm run backup"' -WorkingDirectory "C:\gilira"
Register-ScheduledTask -TaskName "Gilira backup" -Action $backup -Trigger (New-ScheduledTaskTrigger -Daily -At 23:30) -User "SYSTEM"
Start-ScheduledTask -TaskName "Gilira"
```

Bila TV dan loket membuka server langsung (`HOST=0.0.0.0`), izinkan port-nya di firewall:

```powershell
New-NetFirewallRule -DisplayName "Gilira" -Direction Inbound -Protocol TCP -LocalPort 4321 -Action Allow
```

### Docker

```sh
git clone https://github.com/Faarrel/Gilira.git && cd Gilira
nano docker-compose.yml      # ALAMAT_PUBLIK, port, TRUST_PROXY
docker compose up -d --build
docker compose exec gilira node scripts/buat-admin.ts --instansi klinik-sehat --nama-instansi "Klinik Sehat" --username admin --nama "Nama Anda"
```

Data tersimpan di volume `gilira-data`. Migrasi berjalan otomatis setiap kali container dimulai.

### HTTPS

Pakai [Caddy](https://caddyserver.com) (tersedia untuk Linux dan Windows, sertifikat diurus otomatis) dengan `deploy/Caddyfile`, atau nginx dengan `deploy/nginx.conf`. Ganti `antrian.contoh.id` dengan domain Anda. Yang penting:

- **Buffering harus mati** untuk `/api/stream`, kalau tidak monitor terlambat berubah. Kedua contoh konfigurasi sudah mengaturnya.
- Header `Host` asli harus diteruskan.
- Isi `TRUST_PROXY=1` dan `ALAMAT_PUBLIK` di `.env`, lalu restart Gilira.

## Setelah terpasang

1. Masuk di `/login` dengan akun admin.
2. **Layanan & loket**: buat layanan (awalan huruf, misalnya A) dan loket, lalu pilih layanan yang dilayani tiap loket.
3. **Pengguna**: buat akun operator untuk tiap loket.
4. **Perangkat**: buat monitor, layar QR, atau kiosk, lalu buka alamatnya di perangkat masing-masing. Untuk layar penuh dan suara tanpa perlu disentuh, jalankan browser dalam mode kiosk:

```sh
chrome --kiosk --autoplay-policy=no-user-gesture-required "https://antrian.contoh.id/monitor/<token>"
chrome --kiosk --kiosk-printing "https://antrian.contoh.id/kiosk/<token>"
```

Di Windows, `chrome` adalah `"C:\Program Files\Google\Chrome\Application\chrome.exe"`. `--kiosk-printing` mencetak tiket langsung ke printer bawaan tanpa dialog. Klip suara di `public/audio/id/` masih placeholder; panduan merekam suara asli ada di [public/audio/id/README.md](public/audio/id/README.md).

## Backup dan pembaruan

- Backup manual: `npm run backup`. Hasilnya di `data/backup/` (14 terakhir disimpan). Salin juga folder `data/` ke tempat lain secara berkala.
- Memperbarui: `npm run backup`, lalu `git pull`, `npm ci`, `npm run build`, dan restart Gilira: `systemctl restart gilira` di Linux, atau `Stop-ScheduledTask Gilira; Start-ScheduledTask Gilira` di Windows. Migrasi berjalan otomatis.

## Pengembangan

```sh
npm run dev        # server pengembangan
npm test           # tes unit dan integrasi (Vitest)
npm run check      # type check
npm run lint       # ESLint dan Prettier
npm run test:e2e   # tes end-to-end (sekali: npx playwright install chromium)
```

Dibangun dengan Astro, TypeScript, Svelte, Tailwind CSS, SQLite (Drizzle ORM), dan Zod. Alasan setiap keputusan desain dan dependency dicatat di [docs/keputusan.md](docs/keputusan.md).

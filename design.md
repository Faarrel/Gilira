# design.md: Gilira

Acuan tampilan untuk seluruh antarmuka Gilira. Baca bersama `CLAUDE.md`. Dokumen ini menggantikan design.md lama (palet teal dan amber, sidebar ikon). Fitur tidak berubah: yang berubah hanya tampilan dan tata letak.

## 1. Cara memakai gambar referensi

Referensi adalah dashboard manajemen proyek bernuansa hijau; warnanya kemudian diganti palet Ungu Terong (§3). Ambil **gaya visual, tata letak, dan pola komponennya**, bukan isinya.

- Jangan menyalin nama produk, logo, foto, avatar, atau teks dari gambar.
- Jangan menambah fitur yang tidak ada di Gilira hanya karena ada di referensi (kotak masuk, notifikasi, unduh aplikasi, rapat). Pola komponennya dipakai untuk fitur Gilira yang sudah ada (bagian 7).

Pola yang diambil:

| Pola di referensi | Dipakai di Gilira untuk |
|---|---|
| Bingkai putih berisi panel abu muda bersudut besar | Kerangka semua halaman staf |
| Sidebar berlabel dengan grup "MENU" dan "UMUM", penanda aktif di tepi kiri | Navigasi admin dan operator |
| Bilah atas dengan kolom cari berbentuk pil, tombol ikon bulat, dan profil | Semua halaman staf |
| Judul halaman besar dengan subjudul, tombol pil di kanan | Kepala setiap halaman staf |
| Empat kartu statistik, kartu pertama bergradien ungu terong (tanpa tombol panah) | Ringkasan operator dan laporan |
| Grafik batang berbentuk pil, batang kosong bergaris miring | Jam tersibuk dan tiket per hari di laporan |
| Setengah lingkaran (gauge) dengan persen di tengah dan legenda titik | Persentase status tiket di laporan |
| Kartu daftar dengan ikon atau avatar, subteks, dan chip status | Daftar antrian, pengguna, layanan, loket |
| Kartu pengingat dengan tombol pil gelap memanjang | Tiket aktif operator |
| Kartu ungu gelap bertekstur dengan pewaktu besar dan tombol bulat | Pewaktu lama layanan di operator |
| Kartu ungu gelap di dasar sidebar | Status pendaftaran (buka atau ditutup) |

## 2. Prinsip

1. **Tenang dan lega.** Latar terang, kartu putih tanpa garis tebal, jarak lapang. Satu warna utama (ungu terong).
2. **Satu sorotan per layar.** Hanya satu elemen bergradien ungu atau ungu gelap per kelompok: aksi atau angka terpenting.
3. **Status dikenali tanpa membaca.** Warna, ikon, dan teks selalu bersama. Pola garis miring menandai "belum" atau "kosong".
4. **Monitor dibaca dari jauh.** Nomor panggilan tetap elemen terbesar di layar.
5. **Konsisten.** Komponen yang sama tampil sama di semua halaman.

## 3. Palet warna

Nama palet: **Ungu Terong** (aubergine). Ungu kemerahan yang gelap: berbeda dari aplikasi antrian lain yang umumnya hijau atau biru, tetap tenang dan serius untuk jenis usaha apa pun. Netral diberi sedikit rona ungu agar menyatu.

### 3.1 Warna utama (ungu terong)

| Token | Hex | Pemakaian |
|---|---|---|
| `primary-50` | `#F9F0F6` | Latar baris terpilih, hover lembut |
| `primary-100` | `#F1DBEA` | Latar ikon, chip "dipanggil" versi lembut |
| `primary-300` | `#D99CC6` | Batang grafik terang, teks aksen di atas ungu gelap |
| `primary-500` | `#A8437F` | Batang grafik sedang, ikon dekoratif, garis fokus (5,6:1 dengan putih) |
| `primary-600` | `#8A3068` | **Tombol utama, tautan, penanda aktif** (7,8:1 dengan putih) |
| `primary-700` | `#712655` | Hover tombol utama, teks berwarna di latar terang (9,1:1 di panel) |
| `primary-800` | `#5A1E44` | Ujung gradien kartu sorotan |
| `primary-900` | `#461735` | Kartu gelap (pewaktu, status sidebar), batang grafik tergelap |
| `primary-950` | `#2D0E22` | Dasar tekstur kartu gelap |
| `on-primary` | `#FFFFFF` | Teks di atas `primary-600` ke atas |

### 3.2 Aksen (amber)

Amber hanya untuk yang perlu perhatian segera: nomor yang sedang dipanggil di halaman tiket dan monitor.

| Token | Hex | Pemakaian |
|---|---|---|
| `accent-100` | `#FEF3C7` | Latar sorotan lembut |
| `accent-400` | `#FBBF24` | Teks atau cincin sorotan di atas ungu gelap (8,8:1 di `primary-900`) |
| `accent-500` | `#F59E0B` | Penanda "sedang dipanggil" di latar terang (bukan untuk teks) |
| `accent-ink` | `#451A03` | Teks di atas amber |

### 3.3 Netral

Tiga lapis latar, dari luar ke dalam: **kanvas** putih, **panel** abu muda, **kartu** putih.

| Token | Hex | Pemakaian |
|---|---|---|
| `kanvas` | `#FFFFFF` | Latar halaman (bingkai luar) |
| `panel` | `#F5F4F5` | Sidebar, bilah atas, area konten |
| `surface` | `#FFFFFF` | Kartu, modal, tabel, kolom cari |
| `line` | `#E8E4E7` | Garis pemisah dan garis tabel |
| `line-strong` | `#7F777D` | Garis input, kotak centang, garis miring pola (4,3:1) |
| `ink` | `#171316` | Teks utama |
| `ink-muted` | `#5F585D` | Subjudul, label, subteks (6,3:1 di panel) |
| `ink-faint` | `#878086` | Placeholder saja, jangan untuk informasi |

### 3.4 Chip status tiket

Chip berbentuk kotak bersudut 6 px, tinggi 24 px, dengan ikon, teks, latar lembut, dan garis 1 px warna teks dengan opasitas 30%. Semua pasangan teks dan latar minimal 4,5:1.

| Status | Teks | Latar | Ikon |
|---|---|---|---|
| `menunggu` | `#B45309` | `#FEF3C7` | jam |
| `dipanggil` | `#FFFFFF` | `primary-600` (chip penuh, tanpa garis) | pengeras suara |
| `dilayani` | `#6D28D9` | `#EDE9FE` | orang |
| `selesai` | `#15803D` | `#DCFCE7` | centang |
| `dilewati` | `#514A4F` | `#EEECEE` | lompat |
| `ditahan` | `#C2410C` | `#FFEDD5` | jeda |
| `dibatalkan` | `#B91C1C` | `#FEE2E2` | silang |

`aktif`, `nonaktif`, dan `prioritas` memakai pola yang sama (hijau, merah, amber). Hanya `dipanggil` yang berupa chip penuh, karena itu status yang paling perlu dilihat.

Warna umpan balik (kotak pesan, toast):

| Jenis | Teks | Latar |
|---|---|---|
| Sukses | `#15803D` | `#DCFCE7` |
| Peringatan | `#B45309` | `#FEF3C7` |
| Bahaya | `#B91C1C` | `#FEE2E2` |
| Info | `primary-700` | `primary-50` |

### 3.5 Pola garis miring

Menandai nilai "belum", "kosong", atau "menunggu" di grafik, tanpa mengandalkan warna.

```css
background: repeating-linear-gradient(135deg, var(--line-strong) 0 2px, transparent 2px 8px);
```

Selalu disertai legenda berteks atau label nilai.

### 3.6 Kartu sorotan dan kartu gelap

- **Kartu sorotan**: gradien `primary-600` ke `primary-800` (arah 160°) dengan cahaya radial lembut `primary-300` 25% di pojok kiri bawah. Teks putih. Satu per kelompok kartu.
- **Kartu gelap**: latar `primary-950` dengan tekstur garis lengkung tipis (SVG inline di CSS, `primary-800`, tanpa file gambar) dan cahaya radial `primary-600`. Teks putih, angka sorotan boleh `accent-400`.
- Tekstur hanya hiasan: `aria-hidden`, dan teks di atasnya tetap memenuhi 4,5:1 terhadap warna latar tergelap.

### 3.7 Token CSS

Definisikan di `src/styles/global.css`, lalu petakan ke Tailwind (`@theme inline`). Jangan menulis hex langsung di komponen. Nama token Tailwind yang sudah dipakai (`bg`, `surface`, `line`, `ink`, `primary-*`, `accent-*`) tetap, supaya perubahan cukup di satu berkas. `bg` menjadi `panel`, ditambah `kanvas`.

```css
:root {
  --primary-50: #eef6f0;
  --primary-100: #d6ebdd;
  --primary-300: #86c9a0;
  --primary-500: #2f8a5a;
  --primary-600: #1f6b45;
  --primary-700: #185737;
  --primary-800: #12432a;
  --primary-900: #0d3320;
  --primary-950: #072215;
  --on-primary: #ffffff;

  --accent-100: #fef3c7;
  --accent-400: #fbbf24;
  --accent-500: #f59e0b;
  --accent-ink: #451a03;

  --kanvas: #ffffff;
  --bg: #f4f5f4; /* panel */
  --surface: #ffffff;
  --border: #e5e7e5;
  --border-strong: #7a817c;
  --text: #121714;
  --text-muted: #59605b;
  --text-faint: #858c87;
}
```

## 4. Tipografi

- Keluarga huruf: **Plus Jakarta Sans** (grotesk geometris yang mirip referensi, dirancang di Jakarta, lisensi OFL). Cadangan: `system-ui, sans-serif`.
- Pasang secara lokal di `public/fonts/` (subset latin, berat 400, 500, 600, 700), disalin dari paket `@fontsource/plus-jakarta-sans` seperti Poppins dulu. Jangan dari CDN.
- Angka (nomor antrian, statistik, jam, pewaktu) memakai `tabular-nums`.
- Judul besar memakai `letter-spacing: -0.02em`.

| Peran | Ukuran | Berat |
|---|---|---|
| Judul halaman | 32 px | 600 |
| Subjudul halaman | 15 px | 400, `ink-muted` |
| Judul kartu | 17 px | 500 |
| Angka statistik | 48 px | 600 |
| Isi dan tabel | 15 px | 500 |
| Label menu sidebar | 15 px | 500 (aktif 600) |
| Label kecil (grup menu, kepala tabel) | 12 px | 600, huruf kapital, `ink-muted` |
| Subteks | 13 px | 400 |
| Pewaktu (kartu gelap) | 44 px | 600 |
| Nomor tiket (halaman tiket) | 80 px | 700 |
| Nomor dipanggil (monitor 1080p) | 240 px | 700 |

## 5. Tata letak, jarak, bentuk

- Skala jarak kelipatan 4 px: 4, 8, 12, 16, 20, 24, 32, 48.
- Radius: panel 24 px, kartu 20 px, modal 24 px, input 12 px, chip 6 px. Tombol, kolom cari, dan lencana berbentuk pil (999 px). Tombol ikon berbentuk lingkaran.
- Tanpa bayangan pada kartu. Kartu dibedakan dari panel oleh warnanya. Modal dan menu melayang: `0 16px 40px rgb(18 23 20 / 0.16)`.
- Jarak antarpanel dan antarkartu 16 px (12 px di ponsel).

**Kerangka halaman staf (layar ≥ 1024 px)**

```
┌ kanvas (putih, padding 16 px) ─────────────────────────────────────┐
│ ┌ sidebar (panel, 248 px) ┐ ┌ bilah atas (panel, 72 px) ──────────┐│
│ │ logo + Gilira (tengah)  │ │ cari (pil)        ikon ○ ○  profil  ││
│ │ MENU                    │ └─────────────────────────────────────┘│
│ │ ▌ item aktif            │ ┌ area konten (panel) ────────────────┐│
│ │   item                  │ │ Judul halaman          [+ Utama] [ ]││
│ │ UMUM                    │ │ subjudul                            ││
│ │   item                  │ │ ┌kartu┐ ┌kartu┐ ┌kartu┐ ┌kartu┐     ││
│ │                         │ │ ┌ kartu lebar ──┐ ┌kartu┐ ┌kartu┐    ││
│ │ ┌ kartu gelap ┐         │ │                                     ││
│ │ └─────────────┘         │ └─────────────────────────────────────┘│
│ └─────────────────────────┘                                        │
└────────────────────────────────────────────────────────────────────┘
```

- Sidebar dan bilah atas menempel (sticky). Area konten bergulir.
- Lebar konten maksimal 1440 px.
- Grid kartu: 4 kolom di ≥ 1280 px, 2 kolom di 640 sampai 1279 px, 1 kolom di bawahnya.
- Di bawah 1024 px: sidebar menyempit menjadi 72 px (ikon saja, dengan tooltip). Di ponsel sidebar tetap 72 px, dan padding kanvas 8 px.
- Breakpoint: 640, 1024, 1280, 1440. Halaman pengunjung dirancang mulai dari lebar 360 px.

## 6. Komponen

**Sidebar**
- Atas: logo Gilira dan tulisan "Gilira" (28 px, 700), di tengah sidebar. Selalu brand Gilira, bukan nama instansi. Bilah atas tidak menampilkan nama instansi.
- Grup "MENU" (halaman kerja) dan "UMUM" (pengaturan, keluar), label 12 px kapital `ink-muted`.
- Item: tinggi 44 px, ikon garis 20 px dan label, warna `ink-muted`. Hover: teks `ink`.
- Item aktif: teks `ink` 600, ikon `primary-600` versi isi, dan batang 4 px `primary-600` membulat yang menempel di tepi kiri sidebar.
- Lencana angka opsional di kanan item (pil `primary-900`, teks putih 12 px), hanya untuk angka yang sudah tersedia.
- Dasar: kartu gelap (bagian 6, "Kartu gelap") berisi status pendaftaran.

**Bilah atas**
- Kiri: kolom cari berbentuk pil (putih, tinggi 44 px, ikon kaca pembesar, petunjuk pintasan di kanan seperti `Ctrl K` dalam kotak abu kecil), hanya di halaman yang memang punya pencarian. Bila tidak ada, tampilkan nama halaman induk.
- Kanan: tombol ikon bulat 44 px (putih), lalu avatar inisial bulat 44 px, nama (15 px, 600), dan peran (13 px `ink-muted`). Mengklik profil membuka menu akun yang sudah ada.

**Kepala halaman**
- Judul 32 px dan subjudul satu kalimat di bawahnya.
- Aksi di kanan: tombol utama berbentuk pil dengan ikon tambah, lalu tombol sekunder bergaris. Di ponsel aksi turun ke bawah judul dan memanjang penuh.

**Tombol**
- Utama: pil, latar `primary-600`, teks putih 600, tinggi 44 px (staf) atau 56 px (pengunjung dan kiosk). Hover `primary-700`.
- Sekunder: pil putih, garis 1,5 px `ink`, teks `ink`. Hover latar `panel`.
- Kecil: pil putih, garis 1 px `ink`, tinggi 36 px dengan area sentuh 44 px, ikon tambah ("+ Tambah").
- Bahaya: pil `danger`, teks putih.
- Ikon bulat: lingkaran 44 px, putih dengan garis `line` di latar panel. Di kartu gelap: lingkaran putih dengan ikon `primary-900`, atau lingkaran `danger` untuk aksi berhenti.
- Nonaktif: latar `line`, teks `ink-faint`, tanpa hover.
- Fokus: cincin 2 px `primary-600` dengan jarak 2 px (di kartu gelap: `accent-400`).

**Kartu**
- Putih, radius 20 px, padding 20 px (16 px di ponsel), tanpa garis dan bayangan.
- Kepala kartu: judul 17 px di kiri, aksi kecil di kanan (tombol pil kecil).

**Kartu statistik**
- Judul 17 px di kiri atas. Tanpa tombol panah: kartu statistik hanya menampilkan angka.
- Angka 48 px di bawahnya.
- Kaki: chip kecil bergaris (angka perubahan atau ikon) dan keterangan 13 px `primary-700`.
- Kartu pertama dalam satu baris boleh menjadi kartu sorotan (bagian 3.6).

**Grafik batang**
- Batang berbentuk pil (radius penuh), lebar sama, jarak sama. Nilai tertinggi `primary-900`, nilai biasa `primary-600`, nilai yang sedang disorot `primary-300`, nilai kosong atau belum terjadi memakai pola garis miring.
- Label sumbu di bawah (13 px `ink-muted`). Label nilai berupa pil kecil bergaris di atas batang yang disorot, dengan titik penghubung.
- Setiap batang punya `aria-label` berisi nilainya, dan ada tabel data pendamping yang bisa dibuka.

**Gauge setengah lingkaran**
- Busur tebal dengan ujung membulat. Segmen: `primary-600`, `primary-900`, dan pola garis miring.
- Angka persen 48 px di tengah dengan keterangan 13 px di bawahnya.
- Legenda di bawah: titik bulat warna dan teks.

**Daftar dalam kartu**
- Baris: ikon atau avatar inisial bulat 40 px di kiri, judul 15 px 600, subteks 13 px `ink-muted`, chip status atau aksi di kanan.
- Jarak antarbaris 12 px, tanpa garis pemisah. Hover: latar `primary-50` dengan radius 12 px.
- Avatar inisial memakai latar lembut bergilir (`primary-100`, `accent-100`, `#EDE9FE`, `#FFEDD5`) dengan teks gelapnya. Jangan memakai foto.

**Tabel**
- Untuk data yang banyak kolom (laporan, log audit). Di dalam kartu putih.
- Kepala 12 px kapital `ink-muted` tanpa latar. Baris tinggi 52 px, garis bawah `line`, tanpa belang. Hover `primary-50`.
- Angka rata kanan dengan `tabular-nums`.

**Kolom formulir**
- Label 14 px 600 di atas, teks bantu 13 px di bawah, pesan galat `danger` dengan ikon.
- Input tinggi 48 px, radius 12 px, latar putih, garis 1 px `line-strong`. Fokus: garis `primary-600` dan cincin.
- Sakelar: pil 44×24 px, aktif `primary-600`.

**Modal**
- Lebar 560 px, radius 24 px, padding 24 px. Judul 20 px dan tombol tutup bulat di kanan atas.
- Kaki: tombol "Batalkan" (sekunder) dan "Simpan" (utama), keduanya pil.
- Di ponsel tampil sebagai lembar bawah (bottom sheet) dengan sudut atas 24 px.

**Toast**
- Pil gelap `primary-950` dengan teks putih, ikon centang `primary-300`, dan tombol "Tambah lagi" bila ada. Muncul di tengah bawah.

## 7. Halaman Gilira

### 7.1 Operator
Memakai kerangka staf.
- Kepala: nama loket sebagai judul, subjudul daftar layanan yang dilayani, tombol utama **Panggil berikutnya** di kanan.
- Baris statistik: Menunggu (kartu sorotan), Sedang dipanggil, Selesai hari ini, dan Dilewati hari ini.
- Baris tengah:
  - Kartu tiket aktif (pola kartu pengingat): label "Tiket aktif", kode tiket besar `primary-700`, layanan dan waktu panggil di bawahnya, lalu tombol pil gelap memanjang untuk aksi berikutnya yang sah (Panggil berikutnya atau Selesai).
  - Kartu gelap pewaktu: "Lama layanan", pewaktu besar, dan tombol bulat untuk aksi lain (Panggil ulang dan Lewati) dengan label teks di bawah atau tooltip.
- Kartu dilewati hari ini di samping kartu pewaktu, lalu tabel menunggu per layanan (dengan chip prioritas) selebar halaman.
- Tombol bantuan pintasan keyboard tetap di bilah atas.

### 7.2 Admin
Semua halaman admin memakai kerangka staf dan kepala halaman dengan aksi "+ Tambah ...".
- **Layanan dan loket**: dua kartu daftar berdampingan (layanan dengan awalan sebagai ikon bulat, loket dengan nomornya), masing-masing dengan tombol "+ Tambah" kecil.
- **Pengguna**: kartu daftar per peran (operator, admin) dengan avatar inisial, username sebagai subteks, chip aktif atau nonaktif.
- **Pendaftaran**: kartu sakelar buka/tutup dan wajib QR di atas, peta batas lokasi dan QR cetak di bawah.
- **Perangkat**: satu kartu per jenis (monitor, layar QR, kiosk), berisi daftar perangkat dengan tombol salin URL dan cabut.
- **Pengaturan**: kartu formulir per kelompok dalam satu kolom selebar 720 px.
- **Laporan**: baris kartu statistik (total tiket sebagai sorotan, rata-rata tunggu, rata-rata layanan, persentase tidak hadir), lalu grafik batang jam tersibuk, gauge persentase status, dan kartu daftar performa per loket. Tabel rincian dan tombol ekspor CSV di bawah.
- **Log audit**: tabel di dalam kartu.

### 7.3 Daftar (pengunjung)
- Tanpa sidebar. Latar `panel`, isi satu kolom selebar maksimal 480 px.
- Kepala: logo dan tulisan "Gilira" (20 px, 700) di kartu putih. Hanya kiosk yang menampilkan nama instansi.
- Kartu sorotan berisi nama layanan dan jumlah menunggu dalam angka besar, lalu kartu putih berisi estimasi.
- Formulir di kartu putih. Tombol **Ambil nomor antrian** pil 56 px memanjang penuh.
- Tampilan terkunci (QR wajib, ditutup, di luar jam, kedaluwarsa): kartu putih di tengah dengan ikon bulat besar, judul, dan penjelasan singkat.

### 7.4 Tiket
- Kartu sorotan di atas: label layanan, kode tiket 80 px putih, chip status.
- Di bawahnya dua kartu statistik kecil: tiket di depan dan estimasi tunggu. Lalu kartu "Sedang dipanggil".
- Saat `dipanggil`: kartu sorotan berganti menjadi kartu gelap dengan cincin `accent-400`, teks "Silakan menuju [loket]" 32 px `accent-400`, dan ponsel bergetar bila tersedia.
- Tombol batal berupa tombol sekunder di dasar.

### 7.5 Monitor TV
- Tema terang dengan kerangka yang sama (kanvas putih, panel abu, kartu putih), tanpa sidebar.
- Kiri (sekitar 65%): kartu sorotan besar berisi label "Sedang dipanggil", nomor 240 px putih, dan nama loket. Panggilan baru: kartu berkedip lembut 3 kali bersama suara.
- Kanan (sekitar 35%): kartu per loket dengan warna loketnya masing-masing (keputusan yang sudah ada tetap: pengunjung mencari loket lewat warna), riwayat panggilan, jumlah menunggu per layanan, dan media.
- Bilah atas: logo, nama instansi, tanggal, dan jam. Bilah bawah: teks berjalan di panel.
- Tidak ada tombol "Mulai". Bila suara masih diblokir browser, pil gelap kecil "Suara belum aktif" tampil di atas teks berjalan. Indikator offline berupa pil `danger` kecil di pojok.

### 7.6 Layar QR
- Kanvas putih, kartu putih per layanan di panel abu. Susunan kartu tetap: label, awalan dan nama, QR di tengah, ajakan dan hitung mundur.
- Awalan berupa lingkaran `primary-600`. Ajakan berwarna `primary-700`.

### 7.7 Kiosk
- Kerangka halaman daftar, dengan tombol dan teks satu langkah lebih besar.
- Pemilih layanan: kartu putih besar dengan awalan dalam lingkaran sorotan, nama, dan jumlah menunggu.
- Halaman cetak: lebar 58 mm atau 80 mm, hitam putih, tanpa latar berwarna, tanpa tekstur.

### 7.8 Masuk dan halaman galat
- Masuk: kanvas putih, panel abu di tengah layar berisi logo, kartu putih dengan formulir, dan tombol utama pil memanjang.
- 404 dan galat: kartu putih di tengah dengan ikon bulat, judul, dan tombol kembali.

## 8. Logo

- Logo Gilira diwarnai ulang ke palet ini dengan `scripts/warna-logo.ts`: bagian gelap menjadi `primary-900`, bagian terang menjadi `primary-500`.
- Varian terang (putih dan `primary-300`) untuk kartu gelap.

## 9. Aksesibilitas

- Kontras teks minimal 4,5:1. Garis komponen dan bagian grafik yang membawa informasi minimal 3:1.
- `primary-500` dan `accent-500` tidak dipakai untuk teks kecil.
- Status selalu punya teks atau ikon. Pola garis miring selalu punya legenda.
- Semua elemen interaktif bisa dijangkau keyboard, dengan indikator fokus yang jelas, juga di kartu gelap.
- Perubahan status real-time diumumkan lewat `aria-live="polite"`. Panggilan di halaman tiket memakai `aria-live="assertive"`.
- Target sentuh minimal 44 px.
- Tekstur dan cahaya hiasan memakai `aria-hidden` dan tidak menurunkan kontras teks.
- Hormati `prefers-reduced-motion`.

## 10. Gerak

- 150 sampai 200 ms untuk hover dan perubahan kecil, 250 ms untuk modal dan laci.
- Batang grafik dan gauge boleh tumbuh sekali saat dimuat (400 ms), tidak berulang.
- Gerak hanya untuk memberi tahu perubahan: baris baru, status berubah, panggilan baru.

## 11. Hal yang tidak boleh

- Menyalin nama produk, logo, foto, atau avatar dari gambar referensi.
- Menambah fitur hanya karena ada di referensi.
- Menulis warna hex langsung di komponen.
- Memakai lebih dari satu kartu sorotan atau kartu gelap dalam satu kelompok kartu.
- Memakai `ink-faint` atau `primary-500` untuk teks penting.
- Menandai status hanya dengan warna.
- Memuat font, ikon, atau gambar tekstur dari CDN.

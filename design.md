\# design.md: Gilira



Dokumen ini menjadi acuan tampilan untuk seluruh antarmuka Gilira. Baca bersama `Gilira-master-prompt.md`.



\## 1. Cara memakai gambar referensi



Gambar referensi adalah dashboard pendaftaran rawat jalan sebuah klinik. Pakai gambar itu \*\*hanya untuk tata letak, komponen, dan pola interaksi\*\*.



\- \*\*Abaikan warnanya.\*\* Referensi memakai biru dan putih. Gilira memakai palet di bagian 3.

\- \*\*Abaikan istilah medisnya.\*\* Ganti "pasien" dengan "pengunjung", "rawat jalan" dengan "layanan", "rekam medis" dengan "riwayat tiket", "dokter bertugas" dengan "loket atau petugas".

\- Jangan menyalin foto, logo, atau nama dari gambar.



Pola yang diambil dari referensi:



| Pola di referensi | Dipakai di Gilira untuk |

|---|---|

| Sidebar vertikal sempit dengan ikon di sisi kiri | Navigasi halaman admin dan operator |

| Bilah atas dengan judul halaman, notifikasi, dan menu pengguna | Semua halaman staf |

| Kartu sapaan dengan tombol aksi utama | Beranda operator ("Panggil berikutnya") |

| Tiga kartu statistik ringkas | Jumlah menunggu, sedang dilayani, selesai hari ini |

| Tabel daftar dengan kotak centang, baris terpilih disorot, ikon aksi, dan penomoran halaman | Daftar antrian dan laporan |

| Panel detail di sisi kanan | Detail tiket yang dipilih |

| Modal formulir bertingkat | Tambah tiket manual, tambah layanan, tambah pengguna |

| Kolom pencarian dengan saran otomatis (autocomplete) | Cari tiket atau pengunjung |

| Dialog sukses dengan dua tombol ("Tutup" dan "Tambah lagi") | Konfirmasi setelah menyimpan |

| Menu kecil dari ikon gerigi | Cetak tiket, cetak ulang, aksi tambahan |



\## 2. Prinsip



1\. \*\*Jelas dulu, hias belakangan.\*\* Satu aksi utama per layar, tampil paling mencolok.

2\. \*\*Status dikenali tanpa membaca.\*\* Setiap status punya warna, ikon, dan teks. Jangan mengandalkan warna saja.

3\. \*\*Monitor dibaca dari jauh.\*\* Nomor panggilan adalah elemen terbesar di layar.

4\. \*\*Konsisten.\*\* Komponen yang sama tampil sama di semua halaman.

5\. \*\*Sederhana.\*\* Hindari gradien, bayangan tebal, dan animasi yang tidak membawa informasi.



\## 3. Palet warna



Nama palet: \*\*Teal dan Amber\*\*. Teal memberi kesan tenang dan terpercaya untuk jenis usaha apa pun. Amber dipakai hanya untuk hal yang perlu perhatian segera, terutama nomor yang sedang dipanggil.



\### 3.1 Warna utama (teal)



| Token | Hex | Pemakaian |

|---|---|---|

| `primary-50` | `#F0FDFA` | Latar lembut, baris terpilih |

| `primary-100` | `#CCFBF1` | Latar ikon, penanda aktif di sidebar |

| `primary-500` | `#14B8A6` | Ilustrasi, grafik, ikon dekoratif |

| `primary-600` | `#0F766E` | \*\*Tombol utama, tautan, elemen aktif\*\* |

| `primary-700` | `#115E59` | Hover dan tekan pada tombol utama, sidebar |

| `primary-900` | `#134E4A` | Latar sidebar (alternatif gelap) |



\### 3.2 Aksen (amber)



| Token | Hex | Pemakaian |

|---|---|---|

| `accent-100` | `#FEF3C7` | Latar sorotan lembut |

| `accent-400` | `#FBBF24` | Nomor dipanggil di monitor (latar gelap) |

| `accent-500` | `#F59E0B` | Penanda "sedang dipanggil" di halaman terang |

| `accent-ink` | `#451A03` | Teks di atas amber |



\### 3.3 Netral (abu hangat)



| Token | Hex | Pemakaian |

|---|---|---|

| `bg` | `#FAFAF9` | Latar halaman |

| `surface` | `#FFFFFF` | Kartu, modal, tabel |

| `border` | `#E7E5E4` | Garis kartu dan tabel |

| `border-strong` | `#78716C` | Garis input dan kotak centang |

| `text` | `#1C1917` | Teks utama |

| `text-muted` | `#57534E` | Teks pendukung, label |

| `text-faint` | `#78716C` | Placeholder (jangan untuk informasi penting) |



\### 3.4 Warna status tiket



Pasangan teks dan latar di bawah ini memenuhi kontras minimal 4,5:1.



| Status | Teks | Latar | Ikon |

|---|---|---|---|

| `menunggu` | `#B45309` | `#FEF3C7` | jam |

| `dipanggil` | `#115E59` | `#CCFBF1` | pengeras suara |

| `dilayani` | `#6D28D9` | `#EDE9FE` | orang |

| `selesai` | `#15803D` | `#DCFCE7` | centang |

| `dilewati` | `#44403C` | `#E7E5E4` | lompat |

| `ditahan` | `#C2410C` | `#FFEDD5` | jeda |

| `dibatalkan` | `#B91C1C` | `#FEE2E2` | silang |



Warna umpan balik:



| Jenis | Teks | Latar |

|---|---|---|

| Sukses | `#15803D` | `#DCFCE7` |

| Peringatan | `#B45309` | `#FEF3C7` |

| Bahaya | `#B91C1C` | `#FEE2E2` |

| Info | `#115E59` | `#F0FDFA` |



\### 3.5 Tema gelap untuk monitor TV



Monitor selalu memakai tema gelap, agar nyaman dilihat di ruangan dan tidak menyilaukan.



| Token | Hex | Pemakaian |

|---|---|---|

| `monitor-bg` | `#0B1F1E` | Latar layar |

| `monitor-surface` | `#12302E` | Panel riwayat dan statistik |

| `monitor-text` | `#F0FDFA` | Teks utama |

| `monitor-muted` | `#A7C4C0` | Teks pendukung |

| `monitor-call` | `#FBBF24` | Nomor yang sedang dipanggil |

| `monitor-line` | `#1F4744` | Garis pemisah |



\### 3.6 Warna per instansi



Admin bisa mengganti warna utama dan logo instansi. Aturannya:

\- Hanya `primary-600` dan turunannya yang bisa diganti. Netral dan warna status tetap.

\- Saat admin memilih warna, sistem menghitung kontras terhadap putih. Jika di bawah 4,5:1, tampilkan peringatan dan tawarkan versi yang lebih gelap.

\- Turunan (`primary-50`, `primary-100`, `primary-700`) dihitung otomatis dari warna pilihan.



\### 3.7 Token CSS



Definisikan sebagai variabel CSS di satu berkas, lalu petakan ke konfigurasi Tailwind. Jangan menulis hex langsung di komponen.



```css

:root {

&#x20; --primary-50: #F0FDFA;

&#x20; --primary-100: #CCFBF1;

&#x20; --primary-500: #14B8A6;

&#x20; --primary-600: #0F766E;

&#x20; --primary-700: #115E59;

&#x20; --primary-900: #134E4A;



&#x20; --accent-100: #FEF3C7;

&#x20; --accent-400: #FBBF24;

&#x20; --accent-500: #F59E0B;

&#x20; --accent-ink: #451A03;



&#x20; --bg: #FAFAF9;

&#x20; --surface: #FFFFFF;

&#x20; --border: #E7E5E4;

&#x20; --border-strong: #78716C;

&#x20; --text: #1C1917;

&#x20; --text-muted: #57534E;

&#x20; --text-faint: #78716C;



&#x20; --danger: #B91C1C;

&#x20; --danger-bg: #FEE2E2;

&#x20; --success: #15803D;

&#x20; --success-bg: #DCFCE7;

&#x20; --warning: #B45309;

&#x20; --warning-bg: #FEF3C7;

}



\[data-tema="monitor"] {

&#x20; --bg: #0B1F1E;

&#x20; --surface: #12302E;

&#x20; --text: #F0FDFA;

&#x20; --text-muted: #A7C4C0;

&#x20; --border: #1F4744;

&#x20; --call: #FBBF24;

}

```



\## 4. Tipografi



\- Keluarga huruf: \*\*Poppins\*\* (bentuknya mirip referensi). Cadangan: `system-ui, sans-serif`.

\- \*\*Pasang font secara lokal\*\* (self-host) di `public/fonts/`, jangan dari CDN. Gilira harus tetap tampil benar saat internet putus.

\- Angka nomor antrian memakai `font-variant-numeric: tabular-nums` agar lebar angka seragam.



| Peran | Ukuran | Berat |

|---|---|---|

| Judul halaman | 20 px | 600 |

| Judul kartu | 16 px | 600 |

| Isi dan tabel | 14 px | 400 |

| Label formulir | 13 px | 500 |

| Teks bantu | 12 px | 400 |

| Nomor tiket (halaman tiket) | 72 px | 700 |

| Nomor dipanggil (monitor 1080p) | 240 px | 700 |

| Nama loket (monitor) | 72 px | 600 |



Teks bantu 12 px hanya untuk informasi tambahan, bukan untuk instruksi penting.



\## 5. Tata letak, jarak, bentuk



\- Skala jarak kelipatan 4 px: 4, 8, 12, 16, 24, 32, 48.

\- Radius: kartu dan modal 12 px, tombol dan input 8 px, lencana (badge) 999 px.

\- Bayangan tipis saja: `0 1px 2px rgba(28, 25, 23, 0.06)` untuk kartu. Modal: `0 12px 32px rgba(28, 25, 23, 0.18)`.

\- Lebar konten halaman staf maksimal 1440 px.

\- Sidebar 72 px (hanya ikon, dengan tooltip). Bilah atas setinggi 64 px.

\- Breakpoint: 640, 1024, 1440. Halaman daftar dan tiket dirancang mulai dari lebar 360 px.



\## 6. Komponen



\*\*Sidebar\*\*

\- Latar `primary-700`, ikon putih. Item aktif memakai latar `primary-600` dan indikator tipis di tepi kiri.

\- Logo instansi di bagian atas, tombol keluar di bagian bawah.

\- Setiap ikon punya `aria-label` dan tooltip.



\*\*Bilah atas\*\*

\- Judul halaman di kiri. Di kanan: notifikasi, nama dan peran pengguna, serta pemilih loket (khusus operator).



\*\*Tombol\*\*

\- Utama: latar `primary-600`, teks putih. Hover `primary-700`.

\- Sekunder: latar putih, garis `primary-600`, teks `primary-600`.

\- Bahaya: latar `danger`, teks putih.

\- Tombol nonaktif: latar `#E7E5E4`, teks `#78716C`, tanpa hover. Jelaskan alasannya lewat tooltip bila tidak jelas.

\- Tinggi 40 px (staf), 56 px (kiosk dan pengunjung). Fokus: cincin 2 px `primary-500` dengan jarak 2 px.



\*\*Kartu statistik\*\*

\- Ikon dalam kotak `primary-100`, angka besar (24 px, 700), label di bawahnya.

\- Tiga kartu per baris di layar lebar, satu kolom di ponsel.



\*\*Tabel antrian\*\*

\- Kolom: kotak centang, nomor, kode tiket, layanan, nama, jenis (biasa atau prioritas), status, waktu, aksi.

\- Baris terpilih memakai latar `primary-600` dengan teks putih seperti di referensi, atau `primary-50` dengan garis kiri `primary-600` pada tampilan kompak. Pilih satu dan konsisten.

\- Baris bergantian memakai latar `bg` dan `surface`.

\- Penomoran halaman di kanan bawah.

\- Status ditampilkan sebagai lencana (bagian 3.4), bukan teks polos.



\*\*Panel detail (kanan)\*\*

\- Judul, tombol gerigi untuk menu aksi, nomor tiket besar, lencana status, lalu daftar data (layanan, waktu ambil, loket, estimasi, nomor HP yang dimasking).

\- Tombol utama di bawahnya dan tombol penutup memanjang di dasar panel.



\*\*Modal formulir\*\*

\- Lebar 560 px. Judul dan tombol tutup di atas, isi bergulir, tombol "Batalkan" (sekunder) dan "Simpan" (utama) di bawah.

\- Setiap kolom punya label di atas, teks bantu di bawah, dan pesan galat berwarna `danger` dengan ikon.

\- Tombol "Simpan" nonaktif sampai kolom wajib terisi.



\*\*Kolom pencarian dengan saran\*\*

\- Ikon kaca pembesar di kanan. Daftar saran muncul di bawah kolom, dengan bagian yang cocok ditebalkan.

\- Baris terakhir: "Tidak menemukan data? Coba ketik nama lengkap."

\- Dapat dioperasikan dengan panah atas dan bawah, Enter, dan Esc.



\*\*Dialog sukses\*\*

\- Ikon centang `success`, satu kalimat konfirmasi, dua tombol: "Tutup" (sekunder) dan "Tambah lagi" (utama). Tutup otomatis tidak dipakai agar pengguna tidak melewatkan pesan.



\*\*Lencana status\*\*

\- Ikon kecil, teks, latar sesuai bagian 3.4. Tinggi 24 px.



\## 7. Halaman Gilira



\### 7.1 Operator

Memakai pola dashboard referensi.

\- Kiri: sidebar. Tengah atas: kartu sapaan ("Selamat pagi, \[nama]") dengan tombol \*\*Panggil berikutnya\*\* sebagai aksi utama.

\- Baris statistik: menunggu, sedang dilayani, selesai hari ini.

\- Tengah bawah: tabel antrian menunggu.

\- Kanan: panel tiket aktif (nomor besar, timer lama layanan, tombol Panggil ulang, Mulai layani, Selesai, Lewati, Tahan, Transfer).

\- Tiket yang sedang dipanggil diberi penanda `accent-500`.



\### 7.2 Admin

\- Pola yang sama dengan operator. Konten: tabel layanan, loket, pengguna, perangkat monitor, laporan, dan log audit.

\- Tombol "Tambah ..." membuka modal formulir.

\- Laporan memakai kartu statistik dan grafik dengan warna dari `primary-500` dan `accent-500`. Setiap grafik harus punya tabel data pendamping atau label nilai.



\### 7.3 Daftar (pengunjung)

\- Tanpa sidebar. Satu kolom, mobile-first, latar `bg`.

\- Kepala berisi logo dan nama instansi.

\- Layanan sebagai kartu besar yang bisa disentuh, berisi nama, jumlah menunggu, dan estimasi.

\- Setelah memilih, tampilkan formulir singkat di lembar bawah (bottom sheet) di ponsel, atau modal di layar besar.



\### 7.4 Tiket

\- Kartu tunggal di tengah. Nomor tiket sangat besar dengan lencana status.

\- Di bawahnya: tiket di depan, estimasi, nomor yang sedang dipanggil.

\- Saat statusnya `dipanggil`, ubah kartu menjadi latar `accent-100` dengan garis `accent-500`, tampilkan "Silakan menuju \[loket]" dalam teks besar, dan getarkan ponsel jika tersedia.



\### 7.5 Monitor TV

\- Tema gelap (bagian 3.5). Tanpa sidebar dan tanpa elemen yang bisa diklik, kecuali tombol "Mulai" di awal.

\- Pembagian layar 1920x1080:

&#x20; - Area kiri (sekitar 65%): label "Sedang dipanggil", nomor besar berwarna `monitor-call`, dan nama loket.

&#x20; - Area kanan (sekitar 35%): riwayat 5 panggilan terakhir, jumlah menunggu per layanan, dan media samping.

&#x20; - Bilah bawah: teks berjalan dan jam.

\- Panggilan baru: nomor berkedip lembut selama 3 detik, bersamaan dengan suara. Hormati pengaturan `prefers-reduced-motion`: ganti kedip dengan perubahan warna latar statis.

\- Indikator kecil di pojok bila koneksi putus.



\### 7.6 Kiosk

\- Tombol 56 px atau lebih, huruf lebih besar dari halaman daftar biasa.

\- Kembali otomatis ke beranda setelah 15 detik tanpa aktivitas.

\- Halaman cetak: lebar 58 mm atau 80 mm, hitam putih, tanpa latar berwarna. Isi: nama instansi, nomor besar, layanan, tanggal dan jam, jumlah menunggu.



\## 8. Aksesibilitas



\- Kontras teks minimal 4,5:1. Garis komponen (input, kotak centang) minimal 3:1.

\- Semua status punya teks atau ikon, tidak hanya warna.

\- Semua elemen interaktif bisa dijangkau keyboard dengan urutan fokus yang logis dan indikator fokus yang jelas.

\- Perubahan status real-time diumumkan lewat `aria-live="polite"`. Panggilan di halaman tiket memakai `aria-live="assertive"`.

\- Target sentuh minimal 44 px.

\- Hormati `prefers-reduced-motion`.

\- Jangan menyalakan suara otomatis di halaman pengunjung.



\## 9. Gerak



\- Durasi 150 sampai 200 ms untuk transisi kecil, 250 ms untuk modal.

\- Gerak hanya untuk memberi tahu perubahan: baris baru masuk, status berubah, panggilan baru.

\- Tidak ada animasi yang berulang tanpa henti, kecuali indikator memuat.



\## 10. Hal yang tidak boleh



\- Memakai biru dari gambar referensi atau menyalin foto dan logonya.

\- Menulis warna hex langsung di komponen.

\- Memakai teks `text-faint` untuk informasi penting.

\- Menandai status hanya dengan warna.

\- Memuat font atau ikon dari CDN.


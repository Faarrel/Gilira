CREATE TABLE `instansi` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`slug` text NOT NULL,
	`nama` text NOT NULL,
	`logo_url` text,
	`warna_utama` text DEFAULT '#1d4ed8' NOT NULL,
	`zona_waktu` text DEFAULT 'Asia/Jakarta' NOT NULL,
	`waktu_layanan_default_detik` integer DEFAULT 300 NOT NULL,
	`maks_panggil_ulang` integer DEFAULT 3 NOT NULL,
	`wajib_no_hp` integer DEFAULT false NOT NULL,
	`prioritas_aktif` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `instansi_slug_unique` ON `instansi` (`slug`);--> statement-breakpoint
CREATE TABLE `jam_operasional` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`hari` integer NOT NULL,
	`buka` text NOT NULL,
	`tutup` text NOT NULL,
	`libur` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "hari_valid" CHECK(hari between 0 and 6)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jam_operasional_instansi_id_hari_unique` ON `jam_operasional` (`instansi_id`,`hari`);--> statement-breakpoint
CREATE TABLE `layanan` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`nama` text NOT NULL,
	`awalan` text NOT NULL,
	`kuota_harian` integer,
	`aktif` integer DEFAULT true NOT NULL,
	`urutan_tampil` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "awalan_valid" CHECK(length(awalan) between 1 and 2)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `layanan_instansi_id_awalan_unique` ON `layanan` (`instansi_id`,`awalan`);--> statement-breakpoint
CREATE TABLE `log_audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`pengguna_id` integer,
	`aksi` text NOT NULL,
	`detail` text,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `loket` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`nama` text NOT NULL,
	`nomor_tampil` integer NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `loket_layanan` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`loket_id` integer NOT NULL,
	`layanan_id` integer NOT NULL,
	FOREIGN KEY (`loket_id`) REFERENCES `loket`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`layanan_id`) REFERENCES `layanan`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `loket_layanan_loket_id_layanan_id_unique` ON `loket_layanan` (`loket_id`,`layanan_id`);--> statement-breakpoint
CREATE TABLE `panggilan` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`tiket_id` integer NOT NULL,
	`loket_id` integer NOT NULL,
	`pengguna_id` integer NOT NULL,
	`dipanggil_pada` integer NOT NULL,
	`jenis` text NOT NULL,
	FOREIGN KEY (`tiket_id`) REFERENCES `tiket`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`loket_id`) REFERENCES `loket`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "jenis_valid" CHECK(jenis in ('baru', 'ulang'))
);
--> statement-breakpoint
CREATE TABLE `pengaturan_monitor` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`teks_berjalan` text DEFAULT '' NOT NULL,
	`tampilkan_riwayat` integer DEFAULT 5 NOT NULL,
	`tema` text DEFAULT 'gelap' NOT NULL,
	`media_samping` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pengaturan_monitor_instansi_id_unique` ON `pengaturan_monitor` (`instansi_id`);--> statement-breakpoint
CREATE TABLE `pengguna` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`nama` text NOT NULL,
	`username` text NOT NULL,
	`hash_password` text NOT NULL,
	`peran` text NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "peran_valid" CHECK(peran in ('admin', 'supervisor', 'operator'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pengguna_instansi_id_username_unique` ON `pengguna` (`instansi_id`,`username`);--> statement-breakpoint
CREATE TABLE `perangkat_monitor` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`nama` text NOT NULL,
	`token` text NOT NULL,
	`layanan_ditampilkan` text DEFAULT '[]' NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `perangkat_monitor_token_unique` ON `perangkat_monitor` (`token`);--> statement-breakpoint
CREATE TABLE `sesi` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`pengguna_id` integer NOT NULL,
	`hash_id_sesi` text NOT NULL,
	`kedaluwarsa_pada` integer NOT NULL,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sesi_hash_id_sesi_unique` ON `sesi` (`hash_id_sesi`);--> statement-breakpoint
CREATE TABLE `tiket` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`layanan_id` integer NOT NULL,
	`tanggal_antrian` text NOT NULL,
	`nomor_urut` integer NOT NULL,
	`kode_tampil` text NOT NULL,
	`kode_publik` text NOT NULL,
	`status` text DEFAULT 'menunggu' NOT NULL,
	`prioritas` integer DEFAULT 0 NOT NULL,
	`nama_pengunjung` text,
	`no_hp` text,
	`id_pengunjung` text NOT NULL,
	`loket_id` integer,
	`jumlah_dipanggil` integer DEFAULT 0 NOT NULL,
	`dipanggil_pada` integer,
	`mulai_dilayani_pada` integer,
	`selesai_pada` integer,
	`catatan` text,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`layanan_id`) REFERENCES `layanan`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`loket_id`) REFERENCES `loket`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "status_valid" CHECK(status in ('menunggu', 'dipanggil', 'dilayani', 'selesai', 'dilewati', 'ditahan', 'dibatalkan')),
	CONSTRAINT "prioritas_valid" CHECK(prioritas in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tiket_kode_publik_unique` ON `tiket` (`kode_publik`);--> statement-breakpoint
CREATE INDEX `tiket_antrian` ON `tiket` (`instansi_id`,`tanggal_antrian`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `tiket_layanan_id_tanggal_antrian_nomor_urut_unique` ON `tiket` (`layanan_id`,`tanggal_antrian`,`nomor_urut`);
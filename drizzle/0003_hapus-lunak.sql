DROP INDEX `layanan_instansi_id_awalan_unique`;--> statement-breakpoint
ALTER TABLE `layanan` ADD `dihapus_pada` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `layanan_instansi_id_awalan_unique` ON `layanan` (`instansi_id`,`awalan`) WHERE dihapus_pada is null;--> statement-breakpoint
DROP INDEX `pengguna_instansi_id_username_unique`;--> statement-breakpoint
ALTER TABLE `pengguna` ADD `dihapus_pada` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `pengguna_instansi_id_username_unique` ON `pengguna` (`instansi_id`,`username`) WHERE dihapus_pada is null;--> statement-breakpoint
ALTER TABLE `loket` ADD `dihapus_pada` integer;
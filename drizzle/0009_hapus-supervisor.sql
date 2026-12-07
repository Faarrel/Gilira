PRAGMA foreign_keys=OFF;--> statement-breakpoint
-- Supervisor is no longer a role: an existing one keeps calling from its counter as an operator.
UPDATE `pengguna` SET `peran` = 'operator' WHERE `peran` = 'supervisor';--> statement-breakpoint
CREATE TABLE `__new_pengguna` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diubah_pada` integer NOT NULL,
	`instansi_id` integer NOT NULL,
	`nama` text NOT NULL,
	`username` text NOT NULL,
	`hash_password` text NOT NULL,
	`peran` text NOT NULL,
	`loket_id` integer,
	`aktif` integer DEFAULT true NOT NULL,
	`dihapus_pada` integer,
	FOREIGN KEY (`instansi_id`) REFERENCES `instansi`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`loket_id`) REFERENCES `loket`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "peran_valid" CHECK(peran in ('admin', 'operator'))
);
--> statement-breakpoint
INSERT INTO `__new_pengguna`("id", "dibuat_pada", "diubah_pada", "instansi_id", "nama", "username", "hash_password", "peran", "loket_id", "aktif", "dihapus_pada") SELECT "id", "dibuat_pada", "diubah_pada", "instansi_id", "nama", "username", "hash_password", "peran", "loket_id", "aktif", "dihapus_pada" FROM `pengguna`;--> statement-breakpoint
DROP TABLE `pengguna`;--> statement-breakpoint
ALTER TABLE `__new_pengguna` RENAME TO `pengguna`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `pengguna_instansi_id_username_unique` ON `pengguna` (`instansi_id`,`username`) WHERE dihapus_pada is null;
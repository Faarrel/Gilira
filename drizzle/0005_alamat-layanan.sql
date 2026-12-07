ALTER TABLE `layanan` ADD `slug` text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Addresses for existing layanan: the name in lowercase with URL-unsafe characters as "-".
-- The admin can change it later; a clash gets the row id appended.
UPDATE `layanan` SET `slug` = lower(replace(replace(replace(replace(replace(replace(replace(trim(`nama`), ' ', '-'), '/', '-'), '?', '-'), '#', '-'), '&', '-'), '%', '-'), '.', '-'));--> statement-breakpoint
UPDATE `layanan` SET `slug` = lower(`awalan`) || '-' || `id` WHERE `slug` = '' OR `slug` IN ('tiket', 'monitor', 'masuk', 'operator', 'admin', 'layanan', 'unggahan');--> statement-breakpoint
UPDATE `layanan` SET `slug` = `slug` || '-' || `id` WHERE `dihapus_pada` IS NULL AND EXISTS (SELECT 1 FROM `layanan` AS l2 WHERE l2.`instansi_id` = `layanan`.`instansi_id` AND l2.`slug` = `layanan`.`slug` AND l2.`id` < `layanan`.`id` AND l2.`dihapus_pada` IS NULL);--> statement-breakpoint
CREATE UNIQUE INDEX `layanan_instansi_id_slug_unique` ON `layanan` (`instansi_id`,`slug`) WHERE dihapus_pada is null;--> statement-breakpoint
-- The priority choice and the "Aturan antrian" settings left the admin: back to their defaults.
UPDATE `instansi` SET `prioritas_aktif` = 0, `wajib_no_hp` = 0;

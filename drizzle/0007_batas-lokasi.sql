ALTER TABLE `instansi` ADD `batas_lokasi` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `instansi` ADD `lokasi_lat` real;--> statement-breakpoint
ALTER TABLE `instansi` ADD `lokasi_lng` real;--> statement-breakpoint
ALTER TABLE `instansi` ADD `radius_meter` integer DEFAULT 150 NOT NULL;
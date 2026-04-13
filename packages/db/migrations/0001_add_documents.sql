CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`uploaded_by_id` text NOT NULL,
	`name` text NOT NULL,
	`size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`storage_key` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `documents_home_id_idx` ON `documents` (`home_id`);

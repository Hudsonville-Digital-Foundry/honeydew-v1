CREATE TABLE `home_report_links` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`created_by_user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `home_report_links_token_idx` ON `home_report_links` (`token`);--> statement-breakpoint
ALTER TABLE `plants` ADD `is_fixture` integer DEFAULT false NOT NULL;
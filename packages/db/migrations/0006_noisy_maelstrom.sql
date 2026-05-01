CREATE TABLE `notification_failures` (
	`id` text PRIMARY KEY NOT NULL,
	`queue_name` text NOT NULL,
	`kind` text NOT NULL,
	`schema_version` integer NOT NULL,
	`payload` text NOT NULL,
	`attempts` integer NOT NULL,
	`last_error` text,
	`failed_at` integer NOT NULL,
	`replayed_at` integer
);
--> statement-breakpoint
CREATE INDEX `notification_failures_failed_idx` ON `notification_failures` (`failed_at`);
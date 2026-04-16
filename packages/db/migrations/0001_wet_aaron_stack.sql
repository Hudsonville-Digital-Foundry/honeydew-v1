CREATE TABLE `home_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`invited_by_user_id` text NOT NULL,
	`email` text NOT NULL,
	`token` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `home_invites_token_idx` ON `home_invites` (`token`);--> statement-breakpoint
ALTER TABLE `documents` ADD `category` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `completed_at` integer;
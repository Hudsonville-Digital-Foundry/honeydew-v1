CREATE TABLE `control_keypads` (
	`id` text PRIMARY KEY NOT NULL,
	`control_system_id` text NOT NULL,
	`home_id` text NOT NULL,
	`name` text NOT NULL,
	`room_id` text,
	`location` text,
	`manufacturer` text,
	`model_number` text,
	`buttons` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`control_system_id`) REFERENCES `control_systems`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE TABLE `user_home_state` (
	`user_id` text NOT NULL,
	`home_id` text NOT NULL,
	`welcome_dismissed_at` integer,
	PRIMARY KEY(`user_id`, `home_id`),
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);

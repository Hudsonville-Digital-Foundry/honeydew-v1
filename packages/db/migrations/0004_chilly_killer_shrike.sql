CREATE TABLE `org_billing` (
	`organization_id` text PRIMARY KEY NOT NULL,
	`polar_customer_id` text,
	`polar_subscription_id` text,
	`status` text DEFAULT 'trialing' NOT NULL,
	`plan` text,
	`is_founder` integer DEFAULT false NOT NULL,
	`trial_ends_at` integer NOT NULL,
	`current_period_ends_at` integer,
	`cancel_at_period_end` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);

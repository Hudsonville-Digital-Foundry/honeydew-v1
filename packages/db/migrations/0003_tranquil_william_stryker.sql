CREATE TABLE `care_plan_step_materials` (
	`id` text PRIMARY KEY NOT NULL,
	`step_id` text NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`quantity` integer,
	`unit` text,
	`notes` text,
	`purchase_link` text,
	`inventory_item_id` text,
	FOREIGN KEY (`step_id`) REFERENCES `care_plan_steps`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `care_plan_steps` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`order` integer NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`interval_type` text NOT NULL,
	`interval_value` integer NOT NULL,
	`season` text,
	`estimated_minutes` integer,
	`notes` text,
	`needs_plant` integer DEFAULT false NOT NULL,
	`category` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `care_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `care_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`category` text NOT NULL,
	`applicable_zones_min` integer,
	`applicable_zones_max` integer,
	`is_preset` integer DEFAULT false NOT NULL,
	`preset_slug` text,
	`home_id` text,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `care_plans_preset_slug_unique` ON `care_plans` (`preset_slug`);--> statement-breakpoint
CREATE TABLE `home_care_plan_installations` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`plan_id` text,
	`preset_slug` text,
	`installed_at` integer NOT NULL,
	`installed_by_id` text NOT NULL,
	`default_plant_id` text,
	`default_contractor_id` text,
	`notes` text,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `care_plans`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`default_plant_id`) REFERENCES `plants`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`default_contractor_id`) REFERENCES `contractors`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `maintenance_item_plants` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`plant_id` text NOT NULL,
	`home_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `maintenance_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plant_id`) REFERENCES `plants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_item_plants_uidx` ON `maintenance_item_plants` (`item_id`,`plant_id`);--> statement-breakpoint
DROP TABLE `plant_care_completions`;--> statement-breakpoint
DROP TABLE `plant_care_schedules`;--> statement-breakpoint
ALTER TABLE `maintenance_items` ADD `category` text;--> statement-breakpoint
ALTER TABLE `maintenance_items` ADD `assigned_to` text;--> statement-breakpoint
ALTER TABLE `maintenance_items` ADD `contractor_id` text REFERENCES contractors(id);--> statement-breakpoint
-- installation_id soft references home_care_plan_installations(id);
-- D1 does not enforce FK constraints on ALTER TABLE ADD COLUMN.
ALTER TABLE `maintenance_items` ADD `installation_id` text;
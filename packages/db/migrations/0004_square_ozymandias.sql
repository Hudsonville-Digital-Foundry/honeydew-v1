PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_care_plan_step_materials` (
	`id` text PRIMARY KEY NOT NULL,
	`step_id` text NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`quantity` real,
	`unit` text,
	`notes` text,
	`purchase_link` text,
	`inventory_item_id` text,
	FOREIGN KEY (`step_id`) REFERENCES `care_plan_steps`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_care_plan_step_materials`("id", "step_id", "name", "brand", "quantity", "unit", "notes", "purchase_link", "inventory_item_id") SELECT "id", "step_id", "name", "brand", "quantity", "unit", "notes", "purchase_link", "inventory_item_id" FROM `care_plan_step_materials`;--> statement-breakpoint
DROP TABLE `care_plan_step_materials`;--> statement-breakpoint
ALTER TABLE `__new_care_plan_step_materials` RENAME TO `care_plan_step_materials`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_maintenance_items` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`interval_type` text NOT NULL,
	`interval_value` integer NOT NULL,
	`season` text,
	`last_completed_at` integer,
	`next_due_at` integer,
	`category` text,
	`assigned_to` text,
	`contractor_id` text,
	`installation_id` text,
	`inventory_item_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contractor_id`) REFERENCES `contractors`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`installation_id`) REFERENCES `home_care_plan_installations`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_maintenance_items`("id", "home_id", "title", "description", "interval_type", "interval_value", "season", "last_completed_at", "next_due_at", "category", "assigned_to", "contractor_id", "installation_id", "inventory_item_id", "created_at", "updated_at") SELECT "id", "home_id", "title", "description", "interval_type", "interval_value", "season", "last_completed_at", "next_due_at", "category", "assigned_to", "contractor_id", "installation_id", "inventory_item_id", "created_at", "updated_at" FROM `maintenance_items`;--> statement-breakpoint
DROP TABLE `maintenance_items`;--> statement-breakpoint
ALTER TABLE `__new_maintenance_items` RENAME TO `maintenance_items`;
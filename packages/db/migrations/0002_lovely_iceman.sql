CREATE TABLE `inventory_items` (
	`id` text PRIMARY KEY NOT NULL,
	`home_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text,
	`location` text,
	`manufacturer` text,
	`model_number` text,
	`serial_number` text,
	`install_date` integer,
	`purchase_price` integer,
	`warranty_expires_at` integer,
	`condition` text,
	`color` text,
	`dimensions` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `maintenance_items` ADD `inventory_item_id` text REFERENCES inventory_items(id);
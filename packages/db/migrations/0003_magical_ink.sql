ALTER TABLE `maintenance_completions` ADD `home_id` text NOT NULL REFERENCES homes(id);--> statement-breakpoint
ALTER TABLE `maintenance_completions` ADD `cost` integer;--> statement-breakpoint
ALTER TABLE `maintenance_completions` ADD `contractor_id` text REFERENCES contractors(id);
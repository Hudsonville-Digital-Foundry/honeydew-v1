ALTER TABLE `electrical_panels` ADD `room_id` text REFERENCES rooms(id);--> statement-breakpoint
ALTER TABLE `lv_cabinets` ADD `room_id` text REFERENCES rooms(id);
CREATE TABLE `electrical_circuit_rooms` (
	`circuit_id` text NOT NULL,
	`room_id` text NOT NULL,
	PRIMARY KEY(`circuit_id`, `room_id`),
	FOREIGN KEY (`circuit_id`) REFERENCES `electrical_circuits`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `electrical_circuit_rooms_room_idx` ON `electrical_circuit_rooms` (`room_id`);
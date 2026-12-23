CREATE TABLE `entries` (
	`owner` text NOT NULL,
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`content` text NOT NULL,
	`rev` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`owner`, `kind`, `id`)
);

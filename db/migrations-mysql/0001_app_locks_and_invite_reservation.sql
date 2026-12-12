CREATE TABLE IF NOT EXISTS `app_locks` (
	`id` varchar(64) NOT NULL,
	`lock_key` varchar(191) NOT NULL,
	`token` text NOT NULL,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `app_locks_id` PRIMARY KEY(`id`),
	CONSTRAINT `app_locks_lock_key_key` UNIQUE(`lock_key`)
);
--> statement-breakpoint
CREATE INDEX `app_locks_updated_idx` ON `app_locks` (`updated_at`);
--> statement-breakpoint
ALTER TABLE `invitations` ADD COLUMN `reservation_token` text;
--> statement-breakpoint
ALTER TABLE `invitations` ADD COLUMN `reserved_until` datetime;

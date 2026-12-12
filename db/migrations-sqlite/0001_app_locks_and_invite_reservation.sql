CREATE TABLE IF NOT EXISTS `app_locks` (
	`id` text PRIMARY KEY NOT NULL,
	`lock_key` text NOT NULL,
	`token` text NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `app_locks_lock_key_key` ON `app_locks` (`lock_key`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `app_locks_updated_idx` ON `app_locks` (`updated_at`);
--> statement-breakpoint
ALTER TABLE `invitations` ADD COLUMN `reservation_token` text;
--> statement-breakpoint
ALTER TABLE `invitations` ADD COLUMN `reserved_until` integer;

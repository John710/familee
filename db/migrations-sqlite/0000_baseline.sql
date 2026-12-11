CREATE TABLE `api_key` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`last4` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_key_token_hash_key` ON `api_key` (`token_hash`);--> statement-breakpoint
CREATE INDEX `api_key_user_idx` ON `api_key` (`user_id`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tree_id` text,
	`user_id` text,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`changes` text,
	`ip_address` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_log_tree_created_idx` ON `audit_log` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_log_entity_idx` ON `audit_log` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_log_user_idx` ON `audit_log` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `accounts_user_id_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_provider_account_key` ON `accounts` (`provider_id`,`account_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_key` ON `sessions` (`token`);--> statement-breakpoint
CREATE TABLE `two_factor` (
	`id` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` text NOT NULL,
	`verified` integer DEFAULT true,
	`failed_verification_count` integer DEFAULT 0,
	`locked_until` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `twoFactor_secret_idx` ON `two_factor` (`secret`);--> statement-breakpoint
CREATE INDEX `twoFactor_userId_idx` ON `two_factor` (`user_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`username` text,
	`display_username` text,
	`role` text DEFAULT 'viewer' NOT NULL,
	`locale` text DEFAULT 'ru' NOT NULL,
	`two_factor_enabled` integer DEFAULT false,
	`notification_prefs` text,
	`banned` integer DEFAULT false NOT NULL,
	`ban_reason` text,
	`ban_expires` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_key` ON `users` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_key` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);--> statement-breakpoint
CREATE TABLE `event_types` (
	`code` text PRIMARY KEY NOT NULL,
	`applies_to` text DEFAULT 'person' NOT NULL,
	`has_value` integer DEFAULT false NOT NULL,
	`is_vital` integer DEFAULT false NOT NULL,
	`gedcom_tag` text,
	`sort_order` integer DEFAULT 100 NOT NULL,
	`is_custom` integer DEFAULT false NOT NULL,
	`label_fallback` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`type_code` text NOT NULL,
	`person_id` text,
	`family_id` text,
	`place_id` text,
	`value` text,
	`description` text,
	`age_text` text,
	`date_qualifier` text DEFAULT 'exact' NOT NULL,
	`date_precision` text DEFAULT 'day' NOT NULL,
	`calendar` text DEFAULT 'gregorian' NOT NULL,
	`date_start` text,
	`date_end` text,
	`date_original` text,
	`sort_date` text GENERATED ALWAYS AS (coalesce(date_start, date_end)) VIRTUAL,
	`is_primary` integer DEFAULT false NOT NULL,
	`created_by` text,
	`updated_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`type_code`) REFERENCES `event_types`(`code`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "events_subject_xor" CHECK(("events"."person_id" is not null) + ("events"."family_id" is not null) = 1),
	CONSTRAINT "events_date_order" CHECK("events"."date_start" is null or "events"."date_end" is null or "events"."date_start" <= "events"."date_end"),
	CONSTRAINT "events_between_needs_range" CHECK("events"."date_qualifier" <> 'between' or ("events"."date_start" is not null and "events"."date_end" is not null)),
	CONSTRAINT "events_from_to_needs_range" CHECK("events"."date_qualifier" <> 'from_to' or "events"."date_start" is not null),
	CONSTRAINT "events_unknown_has_no_date" CHECK("events"."date_qualifier" <> 'unknown' or ("events"."date_start" is null and "events"."date_end" is null))
);
--> statement-breakpoint
CREATE INDEX `events_person_type_idx` ON `events` (`person_id`,`type_code`);--> statement-breakpoint
CREATE INDEX `events_family_type_idx` ON `events` (`family_id`,`type_code`);--> statement-breakpoint
CREATE INDEX `events_tree_sort_date_idx` ON `events` (`tree_id`,`sort_date`);--> statement-breakpoint
CREATE INDEX `events_place_idx` ON `events` (`place_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `events_person_primary_key` ON `events` (`person_id`,`type_code`) WHERE is_primary and person_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `events_family_primary_key` ON `events` (`family_id`,`type_code`) WHERE is_primary and family_id is not null;--> statement-breakpoint
CREATE TABLE `families` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`type` text DEFAULT 'marriage' NOT NULL,
	`status` text DEFAULT 'unknown' NOT NULL,
	`notes` text,
	`gedcom_xref` text,
	`created_by` text,
	`updated_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `families_tree_id_idx` ON `families` (`tree_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `families_tree_id_id_key` ON `families` (`tree_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `families_gedcom_xref_key` ON `families` (`tree_id`,`gedcom_xref`);--> statement-breakpoint
CREATE TABLE `family_children` (
	`tree_id` text NOT NULL,
	`family_id` text NOT NULL,
	`person_id` text NOT NULL,
	`relation` text DEFAULT 'biological' NOT NULL,
	`relation_by_partner` text DEFAULT '{}' NOT NULL,
	`birth_order` integer,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	PRIMARY KEY(`family_id`, `person_id`),
	FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `family_children_person_idx` ON `family_children` (`person_id`);--> statement-breakpoint
CREATE INDEX `family_children_tree_idx` ON `family_children` (`tree_id`);--> statement-breakpoint
CREATE TABLE `family_partners` (
	`tree_id` text NOT NULL,
	`family_id` text NOT NULL,
	`person_id` text NOT NULL,
	`role` text DEFAULT 'unknown' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	PRIMARY KEY(`family_id`, `person_id`),
	FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `family_partners_person_idx` ON `family_partners` (`person_id`);--> statement-breakpoint
CREATE INDEX `family_partners_tree_idx` ON `family_partners` (`tree_id`);--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text DEFAULT 'viewer' NOT NULL,
	`token_hash` text NOT NULL,
	`invited_by` text,
	`expires_at` integer NOT NULL,
	`accepted_at` integer,
	`accepted_by` text,
	`revoked_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`accepted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "invitations_email_lowercase" CHECK("invitations"."email" = lower("invitations"."email")),
	CONSTRAINT "invitations_role_not_owner" CHECK("invitations"."role" <> 'owner'),
	CONSTRAINT "invitations_expires_after_created" CHECK("invitations"."expires_at" > "invitations"."created_at")
);
--> statement-breakpoint
CREATE INDEX `invitations_tree_idx` ON `invitations` (`tree_id`);--> statement-breakpoint
CREATE INDEX `invitations_email_idx` ON `invitations` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_hash_key` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`kind` text DEFAULT 'photo' NOT NULL,
	`storage_key` text NOT NULL,
	`checksum_sha256` text(64) NOT NULL,
	`original_filename` text,
	`mime_type` text NOT NULL,
	`byte_size` integer NOT NULL,
	`width` integer,
	`height` integer,
	`title` text,
	`description` text,
	`place_id` text,
	`taken_qualifier` text DEFAULT 'exact' NOT NULL,
	`taken_precision` text DEFAULT 'day' NOT NULL,
	`taken_start` text,
	`taken_end` text,
	`taken_original` text,
	`exif` text,
	`uploaded_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "media_byte_size_positive" CHECK("media"."byte_size" > 0),
	CONSTRAINT "media_dimensions_positive" CHECK(("media"."width" is null or "media"."width" > 0) and ("media"."height" is null or "media"."height" > 0)),
	CONSTRAINT "media_taken_order" CHECK("media"."taken_start" is null or "media"."taken_end" is null or "media"."taken_start" <= "media"."taken_end")
);
--> statement-breakpoint
CREATE INDEX `media_tree_idx` ON `media` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `media_place_idx` ON `media` (`place_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_checksum_key` ON `media` (`tree_id`,`checksum_sha256`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_storage_key_key` ON `media` (`storage_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_tree_id_id_key` ON `media` (`tree_id`,`id`);--> statement-breakpoint
CREATE TABLE `media_links` (
	`id` text PRIMARY KEY NOT NULL,
	`media_id` text NOT NULL,
	`person_id` text,
	`family_id` text,
	`event_id` text,
	`place_id` text,
	`source_id` text,
	`role` text DEFAULT 'gallery' NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`crop_x` real,
	`crop_y` real,
	`crop_w` real,
	`crop_h` real,
	`caption` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "media_links_target_xor" CHECK(("media_links"."person_id" is not null) + ("media_links"."family_id" is not null) + ("media_links"."event_id" is not null) + ("media_links"."place_id" is not null) + ("media_links"."source_id" is not null) = 1),
	CONSTRAINT "media_links_crop_complete" CHECK(("media_links"."crop_x" is null and "media_links"."crop_y" is null and "media_links"."crop_w" is null and "media_links"."crop_h" is null) or ("media_links"."crop_x" is not null and "media_links"."crop_y" is not null and "media_links"."crop_w" is not null and "media_links"."crop_h" is not null)),
	CONSTRAINT "media_links_crop_range" CHECK("media_links"."crop_x" is null or ("media_links"."crop_x" >= 0 and "media_links"."crop_y" >= 0 and "media_links"."crop_w" > 0 and "media_links"."crop_h" > 0 and "media_links"."crop_x" + "media_links"."crop_w" <= 1 and "media_links"."crop_y" + "media_links"."crop_h" <= 1))
);
--> statement-breakpoint
CREATE INDEX `media_links_media_idx` ON `media_links` (`media_id`);--> statement-breakpoint
CREATE INDEX `media_links_person_idx` ON `media_links` (`person_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `media_links_family_idx` ON `media_links` (`family_id`);--> statement-breakpoint
CREATE INDEX `media_links_event_idx` ON `media_links` (`event_id`);--> statement-breakpoint
CREATE INDEX `media_links_place_idx` ON `media_links` (`place_id`) WHERE place_id is not null;--> statement-breakpoint
CREATE INDEX `media_links_source_idx` ON `media_links` (`source_id`) WHERE source_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `media_links_person_primary_key` ON `media_links` (`person_id`) WHERE is_primary and person_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `media_links_media_person_key` ON `media_links` (`media_id`,`person_id`) WHERE person_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `media_links_media_event_key` ON `media_links` (`media_id`,`event_id`) WHERE event_id is not null;--> statement-breakpoint
CREATE TABLE `media_people` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`media_id` text NOT NULL,
	`person_id` text NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`tree_id`,`media_id`) REFERENCES `media`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_people_media_person_key` ON `media_people` (`media_id`,`person_id`);--> statement-breakpoint
CREATE INDEX `media_people_person_idx` ON `media_people` (`person_id`);--> statement-breakpoint
CREATE TABLE `media_variants` (
	`id` text PRIMARY KEY NOT NULL,
	`media_id` text NOT NULL,
	`variant` text NOT NULL,
	`format` text NOT NULL,
	`storage_key` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`byte_size` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "media_variants_positive" CHECK("media_variants"."width" > 0 and "media_variants"."height" > 0 and "media_variants"."byte_size" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_variants_key` ON `media_variants` (`media_id`,`variant`,`format`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_variants_storage_key_key` ON `media_variants` (`storage_key`);--> statement-breakpoint
CREATE TABLE `tree_members` (
	`tree_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text DEFAULT 'viewer' NOT NULL,
	`self_person_id` text,
	`self_chosen_at` integer,
	`invited_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	PRIMARY KEY(`tree_id`, `user_id`),
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`self_person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `tree_members_user_idx` ON `tree_members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `tree_members_self_person_key` ON `tree_members` (`tree_id`,`self_person_id`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`title` text,
	`body` text NOT NULL,
	`person_id` text,
	`family_id` text,
	`event_id` text,
	`place_id` text,
	`source_id` text,
	`media_id` text,
	`created_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "notes_body_not_empty" CHECK(trim("notes"."body") <> ''),
	CONSTRAINT "notes_target_at_most_one" CHECK(("notes"."person_id" is not null) + ("notes"."family_id" is not null) + ("notes"."event_id" is not null) + ("notes"."place_id" is not null) + ("notes"."source_id" is not null) + ("notes"."media_id" is not null) <= 1)
);
--> statement-breakpoint
CREATE INDEX `notes_tree_idx` ON `notes` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notes_person_idx` ON `notes` (`person_id`);--> statement-breakpoint
CREATE INDEX `notes_family_idx` ON `notes` (`family_id`) WHERE family_id is not null;--> statement-breakpoint
CREATE INDEX `notes_event_idx` ON `notes` (`event_id`) WHERE event_id is not null;--> statement-breakpoint
CREATE INDEX `notes_place_idx` ON `notes` (`place_id`) WHERE place_id is not null;--> statement-breakpoint
CREATE INDEX `notes_source_idx` ON `notes` (`source_id`) WHERE source_id is not null;--> statement-breakpoint
CREATE INDEX `notes_media_idx` ON `notes` (`media_id`) WHERE media_id is not null;--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`read_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notifications_user_read_idx` ON `notifications` (`user_id`,`read_at`);--> statement-breakpoint
CREATE INDEX `notifications_user_created_idx` ON `notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `person_xrefs` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`person_id` text NOT NULL,
	`xref` text NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `person_xrefs_tree_xref_key` ON `person_xrefs` (`tree_id`,`xref`);--> statement-breakpoint
CREATE INDEX `person_xrefs_person_idx` ON `person_xrefs` (`person_id`);--> statement-breakpoint
CREATE TABLE `person_names` (
	`id` text PRIMARY KEY NOT NULL,
	`person_id` text NOT NULL,
	`type` text DEFAULT 'birth' NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`surname` text,
	`given` text,
	`patronymic` text,
	`prefix` text,
	`suffix` text,
	`nickname` text,
	`surname_at_birth` text,
	`locale` text,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`display` text GENERATED ALWAYS AS (trim(coalesce(nullif(trim(surname), '') || ' ', '') || coalesce(nullif(trim(given), '') || ' ', '') || coalesce(nullif(trim(patronymic), '') || ' ', '') || coalesce(nullif(trim(suffix), ''), ''))) VIRTUAL,
	FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "person_names_not_empty" CHECK(coalesce(trim("person_names"."surname"), '') <> '' or coalesce(trim("person_names"."given"), '') <> '' or coalesce(trim("person_names"."nickname"), '') <> '')
);
--> statement-breakpoint
CREATE INDEX `person_names_person_id_idx` ON `person_names` (`person_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `person_names_primary_key` ON `person_names` (`person_id`) WHERE is_primary;--> statement-breakpoint
CREATE TABLE `persons` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`sex` text DEFAULT 'unknown' NOT NULL,
	`is_living` integer,
	`privacy` text DEFAULT 'members' NOT NULL,
	`headline` text,
	`notes` text,
	`gedcom_xref` text,
	`sort_order` integer,
	`deleted_at` integer,
	`deleted_by` text,
	`created_by` text,
	`updated_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `persons_tree_id_idx` ON `persons` (`tree_id`);--> statement-breakpoint
CREATE INDEX `persons_tree_sort_idx` ON `persons` (`tree_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `persons_trash_idx` ON `persons` (`tree_id`,`deleted_at`) WHERE deleted_at is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `persons_tree_id_id_key` ON `persons` (`tree_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `persons_gedcom_xref_key` ON `persons` (`tree_id`,`gedcom_xref`);--> statement-breakpoint
CREATE TABLE `places` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`kind` text DEFAULT 'other' NOT NULL,
	`full_name` text,
	`latitude` real,
	`longitude` real,
	`former_names` text DEFAULT '[]' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_id`) REFERENCES `places`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "places_no_self_parent" CHECK("places"."parent_id" is null or "places"."parent_id" <> "places"."id"),
	CONSTRAINT "places_name_not_empty" CHECK(trim("places"."name") <> ''),
	CONSTRAINT "places_lat_range" CHECK("places"."latitude" is null or "places"."latitude" between -90 and 90),
	CONSTRAINT "places_lon_range" CHECK("places"."longitude" is null or "places"."longitude" between -180 and 180)
);
--> statement-breakpoint
CREATE INDEX `places_tree_id_idx` ON `places` (`tree_id`);--> statement-breakpoint
CREATE INDEX `places_parent_id_idx` ON `places` (`parent_id`);--> statement-breakpoint
CREATE TABLE `citations` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`person_id` text,
	`family_id` text,
	`event_id` text,
	`page` text,
	`quality` integer DEFAULT 2 NOT NULL,
	`date_original` text,
	`text_excerpt` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "citations_target_xor" CHECK(("citations"."person_id" is not null) + ("citations"."family_id" is not null) + ("citations"."event_id" is not null) = 1),
	CONSTRAINT "citations_quality_range" CHECK("citations"."quality" between 0 and 3)
);
--> statement-breakpoint
CREATE INDEX `citations_source_idx` ON `citations` (`source_id`);--> statement-breakpoint
CREATE INDEX `citations_person_idx` ON `citations` (`person_id`);--> statement-breakpoint
CREATE INDEX `citations_event_idx` ON `citations` (`event_id`);--> statement-breakpoint
CREATE INDEX `citations_family_idx` ON `citations` (`family_id`) WHERE family_id is not null;--> statement-breakpoint
CREATE TABLE `repositories` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`website` text,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `repositories_tree_idx` ON `repositories` (`tree_id`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`repository_id` text,
	`title` text NOT NULL,
	`author` text,
	`publication` text,
	`call_number` text,
	`text_excerpt` text,
	`url` text,
	`gedcom_xref` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `sources_tree_idx` ON `sources` (`tree_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sources_gedcom_xref_key` ON `sources` (`tree_id`,`gedcom_xref`);--> statement-breakpoint
CREATE TABLE `schema_migrations` (
	`version` text PRIMARY KEY NOT NULL,
	`applied_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trees` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`logo_data` text,
	`default_locale` text DEFAULT 'ru' NOT NULL,
	`calendar_token` text NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `trees_calendar_token_key` ON `trees` (`calendar_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `trees_slug_key` ON `trees` (`slug`);
CREATE VIEW parent_child AS
select
    fc.tree_id,
    fp.person_id as parent_id,
    fc.person_id as child_id,
    fc.family_id,
    fp.role as parent_role,
    fc.relation,
    coalesce(
        json_extract(fc.relation_by_partner, '$."' || fp.person_id || '"'),
        fc.relation
    ) as effective_relation,
    fc.birth_order
from family_children fc
join family_partners fp
  on fp.family_id = fc.family_id
 and fp.person_id <> fc.person_id
join persons pp on pp.id = fp.person_id
join persons cp on cp.id = fc.person_id
where pp.deleted_at is null
  and cp.deleted_at is null;
--> statement-breakpoint
CREATE VIEW person_cards AS
select
    p.id as person_id,
    p.tree_id,
    p.sex,
    p.privacy,
    p.headline,
    p.sort_order,
    p.gedcom_xref,
    n.display as full_name,
    n.surname,
    n.given,
    n.patronymic,
    n.nickname,
    n.surname_at_birth,
    birth.id as birth_event_id,
    birth.date_start as birth_date,
    birth.date_end as birth_date_end,
    birth.date_qualifier as birth_qualifier,
    birth.date_precision as birth_precision,
    birth.date_original as birth_original,
    cast(substr(birth.date_start, 1, 4) as integer) as birth_year,
    bp.full_name as birth_place,
    death.id as death_event_id,
    death.date_start as death_date,
    death.date_end as death_date_end,
    death.date_qualifier as death_qualifier,
    death.date_precision as death_precision,
    death.date_original as death_original,
    cast(substr(death.date_start, 1, 4) as integer) as death_year,
    dp.full_name as death_place,
    case
        when p.is_living is not null then p.is_living
        when death.date_start is not null then 0
        else 1
    end as is_living,
    ml.media_id as portrait_media_id,
    m.storage_key as portrait_storage_key,
    m.width as portrait_width,
    m.height as portrait_height,
    ml.crop_x,
    ml.crop_y,
    ml.crop_w,
    ml.crop_h,
    (select json_group_object(v.variant || '.' || v.format, v.storage_key)
       from media_variants v
      where v.media_id = m.id) as portrait_variants,
    p.updated_at
from persons p
left join person_names n
  on n.person_id = p.id and n.is_primary
left join events birth
  on birth.person_id = p.id and birth.type_code = 'birth' and birth.is_primary
left join events death
  on death.person_id = p.id and death.type_code = 'death' and death.is_primary
left join places bp on bp.id = birth.place_id
left join places dp on dp.id = death.place_id
left join media_links ml
  on ml.person_id = p.id and ml.is_primary
left join media m on m.id = ml.media_id
where p.deleted_at is null;

INSERT INTO "event_types" ("code", "applies_to", "has_value", "is_vital", "gedcom_tag", "sort_order", "is_custom", "label_fallback") VALUES
    ('birth', 'person', 0, 1, 'BIRT', 10, 0, 'Birth'),
    ('christening', 'person', 0, 0, 'CHR', 20, 0, 'Christening'),
    ('baptism', 'person', 0, 0, 'BAPM', 21, 0, 'Baptism (adult)'),
    ('blessing', 'person', 0, 0, 'BLES', 22, 0, 'Blessing'),
    ('circumcision', 'person', 0, 0, 'EVEN', 23, 0, 'Circumcision'),
    ('adoption', 'person', 0, 1, 'ADOP', 30, 0, 'Adoption'),
    ('naming', 'person', 1, 0, 'EVEN', 35, 0, 'Naming'),
    ('bar_mitzvah', 'person', 0, 0, 'BARM', 40, 0, 'Bar mitzvah'),
    ('bas_mitzvah', 'person', 0, 0, 'BASM', 41, 0, 'Bat mitzvah'),
    ('first_communion', 'person', 0, 0, 'FCOM', 42, 0, 'First communion'),
    ('confirmation', 'person', 0, 0, 'CONF', 43, 0, 'Confirmation'),
    ('ordination', 'person', 1, 0, 'ORDN', 44, 0, 'Ordination'),
    ('graduation', 'person', 1, 0, 'GRAD', 120, 0, 'Graduation'),
    ('military_service', 'person', 1, 0, 'EVEN', 130, 0, 'Military service'),
    ('military_award', 'person', 1, 0, 'EVEN', 131, 0, 'Military award'),
    ('war_participation', 'person', 1, 0, 'EVEN', 132, 0, 'War participation'),
    ('missing_in_action', 'person', 0, 0, 'EVEN', 133, 0, 'Missing in action'),
    ('captivity', 'person', 1, 0, 'EVEN', 134, 0, 'Captivity'),
    ('retirement', 'person', 0, 0, 'RETI', 140, 0, 'Retirement'),
    ('emigration', 'person', 0, 0, 'EMIG', 150, 0, 'Emigration'),
    ('immigration', 'person', 0, 0, 'IMMI', 151, 0, 'Immigration'),
    ('naturalization', 'person', 0, 0, 'NATU', 152, 0, 'Naturalization'),
    ('deportation', 'person', 1, 0, 'EVEN', 153, 0, 'Deportation'),
    ('repression', 'person', 1, 0, 'EVEN', 160, 0, 'Political repression'),
    ('rehabilitation', 'person', 1, 0, 'EVEN', 161, 0, 'Rehabilitation'),
    ('name_change', 'person', 1, 0, 'EVEN', 170, 0, 'Name change'),
    ('award', 'person', 1, 0, 'EVEN', 180, 0, 'Award'),
    ('occupation', 'person', 1, 0, 'OCCU', 500, 0, 'Occupation'),
    ('education', 'person', 1, 0, 'EDUC', 501, 0, 'Education'),
    ('title', 'person', 1, 0, 'TITL', 502, 0, 'Title or rank'),
    ('nationality', 'person', 1, 0, 'NATI', 503, 0, 'Nationality'),
    ('religion', 'person', 1, 0, 'RELI', 504, 0, 'Religion'),
    ('caste', 'person', 1, 0, 'CAST', 505, 0, 'Caste or estate'),
    ('property', 'person', 1, 0, 'PROP', 506, 0, 'Property'),
    ('physical_description', 'person', 1, 0, 'DSCR', 507, 0, 'Physical description'),
    ('national_id', 'person', 1, 0, 'IDNO', 508, 0, 'Identity document'),
    ('social_security', 'person', 1, 0, 'SSN', 509, 0, 'Social security number'),
    ('marriages_count', 'person', 1, 0, 'NMR', 510, 0, 'Number of marriages'),
    ('fact', 'person', 1, 0, 'FACT', 590, 0, 'Fact'),
    ('residence', 'both', 1, 0, 'RESI', 300, 0, 'Residence'),
    ('census', 'both', 1, 0, 'CENS', 310, 0, 'Census'),
    ('children_count', 'both', 1, 0, 'NCHI', 520, 0, 'Number of children'),
    ('event', 'both', 1, 0, 'EVEN', 600, 0, 'Event'),
    ('engagement', 'family', 0, 0, 'ENGA', 200, 0, 'Engagement'),
    ('marriage_bann', 'family', 0, 0, 'MARB', 201, 0, 'Marriage banns'),
    ('marriage_contract', 'family', 0, 0, 'MARC', 202, 0, 'Marriage contract'),
    ('marriage_license', 'family', 0, 0, 'MARL', 203, 0, 'Marriage license'),
    ('marriage_settlement', 'family', 0, 0, 'MARS', 204, 0, 'Marriage settlement'),
    ('marriage', 'family', 0, 1, 'MARR', 210, 0, 'Marriage'),
    ('separation', 'family', 0, 0, 'EVEN', 220, 0, 'Separation'),
    ('divorce_filed', 'family', 0, 0, 'DIVF', 230, 0, 'Divorce filed'),
    ('divorce', 'family', 0, 1, 'DIV', 231, 0, 'Divorce'),
    ('annulment', 'family', 0, 1, 'ANUL', 232, 0, 'Annulment'),
    ('death', 'person', 0, 1, 'DEAT', 900, 0, 'Death'),
    ('burial', 'person', 0, 1, 'BURI', 910, 0, 'Burial'),
    ('cremation', 'person', 0, 0, 'CREM', 911, 0, 'Cremation'),
    ('reburial', 'person', 0, 0, 'EVEN', 912, 0, 'Reburial'),
    ('cause_of_death', 'person', 1, 0, 'EVEN', 913, 0, 'Cause of death'),
    ('probate', 'person', 0, 0, 'PROB', 920, 0, 'Probate'),
    ('will', 'person', 0, 0, 'WILL', 921, 0, 'Will');

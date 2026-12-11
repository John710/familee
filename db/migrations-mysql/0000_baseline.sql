CREATE TABLE `api_key` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`name` text NOT NULL,
	`token_hash` varchar(191) NOT NULL,
	`last4` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`last_used_at` datetime,
	CONSTRAINT `api_key_id` PRIMARY KEY(`id`),
	CONSTRAINT `api_key_token_hash_key` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tree_id` varchar(64),
	`user_id` varchar(191),
	`action` enum('create','update','delete','restore','merge','import','export') NOT NULL,
	`entity_type` varchar(191) NOT NULL,
	`entity_id` varchar(191),
	`changes` json,
	`ip_address` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` varchar(191) NOT NULL,
	`account_id` varchar(191) NOT NULL,
	`provider_id` varchar(191) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` datetime,
	`refresh_token_expires_at` datetime,
	`scope` text,
	`password` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `accounts_provider_account_key` UNIQUE(`provider_id`,`account_id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(191) NOT NULL,
	`token` varchar(191) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`expires_at` datetime NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_key` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `two_factor` (
	`id` varchar(191) NOT NULL,
	`secret` varchar(191) NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`verified` boolean DEFAULT true,
	`failed_verification_count` int DEFAULT 0,
	`locked_until` datetime,
	CONSTRAINT `two_factor_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(191) NOT NULL,
	`name` text NOT NULL DEFAULT (''),
	`email` varchar(191) NOT NULL,
	`email_verified` boolean NOT NULL DEFAULT false,
	`image` text,
	`username` varchar(191),
	`display_username` text,
	`role` enum('admin','editor','viewer') NOT NULL DEFAULT 'viewer',
	`locale` text NOT NULL DEFAULT ('ru'),
	`two_factor_enabled` boolean DEFAULT false,
	`notification_prefs` text,
	`banned` boolean NOT NULL DEFAULT false,
	`ban_reason` text,
	`ban_expires` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_key` UNIQUE(`email`),
	CONSTRAINT `users_username_key` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` varchar(191) NOT NULL,
	`identifier` varchar(191) NOT NULL,
	`value` text NOT NULL,
	`expires_at` datetime NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `event_types` (
	`code` varchar(191) NOT NULL,
	`applies_to` enum('person','family','both') NOT NULL DEFAULT 'person',
	`has_value` boolean NOT NULL DEFAULT false,
	`is_vital` boolean NOT NULL DEFAULT false,
	`gedcom_tag` text,
	`sort_order` smallint NOT NULL DEFAULT 100,
	`is_custom` boolean NOT NULL DEFAULT false,
	`label_fallback` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `event_types_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`type_code` varchar(191) NOT NULL,
	`person_id` varchar(64),
	`family_id` varchar(64),
	`place_id` varchar(64),
	`value` text,
	`description` text,
	`age_text` text,
	`date_qualifier` enum('exact','about','before','after','between','from_to','estimated','calculated','unknown') NOT NULL DEFAULT 'exact',
	`date_precision` enum('day','month','year','decade','century') NOT NULL DEFAULT 'day',
	`calendar` enum('gregorian','julian','hebrew','french_republican','unknown') NOT NULL DEFAULT 'gregorian',
	`date_start` date,
	`date_end` date,
	`date_original` text,
	`sort_date` date GENERATED ALWAYS AS (coalesce(date_start, date_end)) VIRTUAL,
	`is_primary` boolean NOT NULL DEFAULT false,
	`created_by` varchar(191),
	`updated_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `events_id` PRIMARY KEY(`id`),
	CONSTRAINT `events_subject_xor` CHECK((`events`.`person_id` is not null) + (`events`.`family_id` is not null) = 1),
	CONSTRAINT `events_date_order` CHECK(`events`.`date_start` is null or `events`.`date_end` is null or `events`.`date_start` <= `events`.`date_end`),
	CONSTRAINT `events_between_needs_range` CHECK(`events`.`date_qualifier` <> 'between' or (`events`.`date_start` is not null and `events`.`date_end` is not null)),
	CONSTRAINT `events_from_to_needs_range` CHECK(`events`.`date_qualifier` <> 'from_to' or `events`.`date_start` is not null),
	CONSTRAINT `events_unknown_has_no_date` CHECK(`events`.`date_qualifier` <> 'unknown' or (`events`.`date_start` is null and `events`.`date_end` is null))
);
--> statement-breakpoint
CREATE TABLE `families` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`type` enum('marriage','partnership','civil_union','single_parent','unknown') NOT NULL DEFAULT 'marriage',
	`status` enum('active','divorced','annulled','widowed','separated','unknown') NOT NULL DEFAULT 'unknown',
	`notes` text,
	`gedcom_xref` varchar(191),
	`created_by` varchar(191),
	`updated_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `families_id` PRIMARY KEY(`id`),
	CONSTRAINT `families_tree_id_id_key` UNIQUE(`tree_id`,`id`),
	CONSTRAINT `families_gedcom_xref_key` UNIQUE(`tree_id`,`gedcom_xref`)
);
--> statement-breakpoint
CREATE TABLE `family_children` (
	`tree_id` varchar(64) NOT NULL,
	`family_id` varchar(64) NOT NULL,
	`person_id` varchar(64) NOT NULL,
	`relation` enum('biological','adopted','step','foster','guardianship','sealing','unknown') NOT NULL DEFAULT 'biological',
	`relation_by_partner` json NOT NULL DEFAULT ('{}'),
	`birth_order` smallint,
	`notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `family_children_pkey` PRIMARY KEY(`family_id`,`person_id`)
);
--> statement-breakpoint
CREATE TABLE `family_partners` (
	`tree_id` varchar(64) NOT NULL,
	`family_id` varchar(64) NOT NULL,
	`person_id` varchar(64) NOT NULL,
	`role` enum('husband','wife','partner','unknown') NOT NULL DEFAULT 'unknown',
	`sort_order` smallint NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `family_partners_pkey` PRIMARY KEY(`family_id`,`person_id`)
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`email` varchar(191) NOT NULL,
	`role` enum('owner','admin','editor','viewer') NOT NULL DEFAULT 'viewer',
	`token_hash` varchar(191) NOT NULL,
	`invited_by` varchar(191),
	`expires_at` datetime NOT NULL,
	`accepted_at` datetime,
	`accepted_by` varchar(191),
	`revoked_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `invitations_id` PRIMARY KEY(`id`),
	CONSTRAINT `invitations_token_hash_key` UNIQUE(`token_hash`),
	CONSTRAINT `invitations_email_lowercase` CHECK(`invitations`.`email` = lower(`invitations`.`email`)),
	CONSTRAINT `invitations_role_not_owner` CHECK(`invitations`.`role` <> 'owner'),
	CONSTRAINT `invitations_expires_after_created` CHECK(`invitations`.`expires_at` > `invitations`.`created_at`)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`kind` enum('photo','document','audio','video','other') NOT NULL DEFAULT 'photo',
	`storage_key` varchar(191) NOT NULL,
	`checksum_sha256` char(64) NOT NULL,
	`original_filename` text,
	`mime_type` text NOT NULL,
	`byte_size` bigint NOT NULL,
	`width` int,
	`height` int,
	`title` text,
	`description` text,
	`place_id` varchar(64),
	`taken_qualifier` enum('exact','about','before','after','between','from_to','estimated','calculated','unknown') NOT NULL DEFAULT 'exact',
	`taken_precision` enum('day','month','year','decade','century') NOT NULL DEFAULT 'day',
	`taken_start` date,
	`taken_end` date,
	`taken_original` text,
	`exif` json,
	`uploaded_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `media_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_checksum_key` UNIQUE(`tree_id`,`checksum_sha256`),
	CONSTRAINT `media_storage_key_key` UNIQUE(`storage_key`),
	CONSTRAINT `media_tree_id_id_key` UNIQUE(`tree_id`,`id`),
	CONSTRAINT `media_byte_size_positive` CHECK(`media`.`byte_size` > 0),
	CONSTRAINT `media_dimensions_positive` CHECK((`media`.`width` is null or `media`.`width` > 0) and (`media`.`height` is null or `media`.`height` > 0)),
	CONSTRAINT `media_taken_order` CHECK(`media`.`taken_start` is null or `media`.`taken_end` is null or `media`.`taken_start` <= `media`.`taken_end`)
);
--> statement-breakpoint
CREATE TABLE `media_links` (
	`id` varchar(64) NOT NULL,
	`media_id` varchar(64) NOT NULL,
	`person_id` varchar(64),
	`family_id` varchar(64),
	`event_id` varchar(64),
	`place_id` varchar(64),
	`source_id` varchar(64),
	`role` enum('portrait','gallery','document','headstone','signature','other') NOT NULL DEFAULT 'gallery',
	`is_primary` boolean NOT NULL DEFAULT false,
	`crop_x` decimal(6,5),
	`crop_y` decimal(6,5),
	`crop_w` decimal(6,5),
	`crop_h` decimal(6,5),
	`caption` text,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `media_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_links_person_primary_key` UNIQUE(`person_id`),
	CONSTRAINT `media_links_media_person_key` UNIQUE(`media_id`,`person_id`),
	CONSTRAINT `media_links_media_event_key` UNIQUE(`media_id`,`event_id`),
	CONSTRAINT `media_links_target_xor` CHECK((`media_links`.`person_id` is not null) + (`media_links`.`family_id` is not null) + (`media_links`.`event_id` is not null) + (`media_links`.`place_id` is not null) + (`media_links`.`source_id` is not null) = 1),
	CONSTRAINT `media_links_crop_complete` CHECK((`media_links`.`crop_x` is null and `media_links`.`crop_y` is null and `media_links`.`crop_w` is null and `media_links`.`crop_h` is null) or (`media_links`.`crop_x` is not null and `media_links`.`crop_y` is not null and `media_links`.`crop_w` is not null and `media_links`.`crop_h` is not null)),
	CONSTRAINT `media_links_crop_range` CHECK(`media_links`.`crop_x` is null or (`media_links`.`crop_x` >= 0 and `media_links`.`crop_y` >= 0 and `media_links`.`crop_w` > 0 and `media_links`.`crop_h` > 0 and `media_links`.`crop_x` + `media_links`.`crop_w` <= 1 and `media_links`.`crop_y` + `media_links`.`crop_h` <= 1))
);
--> statement-breakpoint
CREATE TABLE `media_people` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`media_id` varchar(64) NOT NULL,
	`person_id` varchar(64) NOT NULL,
	`created_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `media_people_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_people_media_person_key` UNIQUE(`media_id`,`person_id`)
);
--> statement-breakpoint
CREATE TABLE `media_variants` (
	`id` varchar(64) NOT NULL,
	`media_id` varchar(64) NOT NULL,
	`variant` enum('thumb','small','medium','large','original') NOT NULL,
	`format` varchar(191) NOT NULL,
	`storage_key` varchar(191) NOT NULL,
	`width` int NOT NULL,
	`height` int NOT NULL,
	`byte_size` bigint NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `media_variants_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_variants_key` UNIQUE(`media_id`,`variant`,`format`),
	CONSTRAINT `media_variants_storage_key_key` UNIQUE(`storage_key`),
	CONSTRAINT `media_variants_positive` CHECK(`media_variants`.`width` > 0 and `media_variants`.`height` > 0 and `media_variants`.`byte_size` > 0)
);
--> statement-breakpoint
CREATE TABLE `tree_members` (
	`tree_id` varchar(64) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`role` enum('owner','admin','editor','viewer') NOT NULL DEFAULT 'viewer',
	`self_person_id` varchar(64),
	`self_chosen_at` datetime,
	`invited_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `tree_members_pkey` PRIMARY KEY(`tree_id`,`user_id`),
	CONSTRAINT `tree_members_self_person_key` UNIQUE(`tree_id`,`self_person_id`)
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`title` text,
	`body` text NOT NULL,
	`person_id` varchar(64),
	`family_id` varchar(64),
	`event_id` varchar(64),
	`place_id` varchar(64),
	`source_id` varchar(64),
	`media_id` varchar(64),
	`created_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `notes_id` PRIMARY KEY(`id`),
	CONSTRAINT `notes_body_not_empty` CHECK(trim(`notes`.`body`) <> ''),
	CONSTRAINT `notes_target_at_most_one` CHECK((`notes`.`person_id` is not null) + (`notes`.`family_id` is not null) + (`notes`.`event_id` is not null) + (`notes`.`place_id` is not null) + (`notes`.`source_id` is not null) + (`notes`.`media_id` is not null) <= 1)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(191) NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`data` json NOT NULL DEFAULT ('{}'),
	`read_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `person_xrefs` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`person_id` varchar(64) NOT NULL,
	`xref` varchar(191) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `person_xrefs_id` PRIMARY KEY(`id`),
	CONSTRAINT `person_xrefs_tree_xref_key` UNIQUE(`tree_id`,`xref`)
);
--> statement-breakpoint
CREATE TABLE `person_names` (
	`id` varchar(64) NOT NULL,
	`person_id` varchar(64) NOT NULL,
	`type` enum('birth','married','maiden','also_known_as','nickname','religious','immigrant','legal','transliteration','other') NOT NULL DEFAULT 'birth',
	`is_primary` boolean NOT NULL DEFAULT false,
	`surname` text,
	`given` text,
	`patronymic` text,
	`prefix` text,
	`suffix` text,
	`nickname` text,
	`surname_at_birth` text,
	`locale` text,
	`notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`display` text GENERATED ALWAYS AS (trim(concat(coalesce(concat(nullif(trim(surname), ''), ' '), ''), coalesce(concat(nullif(trim(given), ''), ' '), ''), coalesce(concat(nullif(trim(patronymic), ''), ' '), ''), coalesce(nullif(trim(suffix), ''), '')))) VIRTUAL,
	CONSTRAINT `person_names_id` PRIMARY KEY(`id`),
	CONSTRAINT `person_names_not_empty` CHECK(coalesce(trim(`person_names`.`surname`), '') <> '' or coalesce(trim(`person_names`.`given`), '') <> '' or coalesce(trim(`person_names`.`nickname`), '') <> '')
);
--> statement-breakpoint
CREATE TABLE `persons` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`sex` enum('male','female','unknown') NOT NULL DEFAULT 'unknown',
	`is_living` boolean,
	`privacy` enum('public','members','private') NOT NULL DEFAULT 'members',
	`headline` text,
	`notes` text,
	`gedcom_xref` varchar(191),
	`sort_order` int,
	`deleted_at` datetime,
	`deleted_by` varchar(191),
	`created_by` varchar(191),
	`updated_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `persons_id` PRIMARY KEY(`id`),
	CONSTRAINT `persons_tree_id_id_key` UNIQUE(`tree_id`,`id`),
	CONSTRAINT `persons_gedcom_xref_key` UNIQUE(`tree_id`,`gedcom_xref`)
);
--> statement-breakpoint
CREATE TABLE `places` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`parent_id` varchar(64),
	`name` text NOT NULL,
	`kind` enum('country','region','oblast','krai','republic','district','city','town','village','settlement','street','building','cemetery','church','hospital','other') NOT NULL DEFAULT 'other',
	`full_name` text,
	`latitude` decimal(9,6),
	`longitude` decimal(9,6),
	`former_names` json NOT NULL DEFAULT (CAST('[]' AS JSON)),
	`notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `places_id` PRIMARY KEY(`id`),
	CONSTRAINT `places_name_not_empty` CHECK(trim(`places`.`name`) <> ''),
	CONSTRAINT `places_lat_range` CHECK(`places`.`latitude` is null or `places`.`latitude` between -90 and 90),
	CONSTRAINT `places_lon_range` CHECK(`places`.`longitude` is null or `places`.`longitude` between -180 and 180)
);
--> statement-breakpoint
CREATE TABLE `citations` (
	`id` varchar(64) NOT NULL,
	`source_id` varchar(64) NOT NULL,
	`person_id` varchar(64),
	`family_id` varchar(64),
	`event_id` varchar(64),
	`page` text,
	`quality` smallint NOT NULL DEFAULT 2,
	`date_original` text,
	`text_excerpt` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `citations_id` PRIMARY KEY(`id`),
	CONSTRAINT `citations_target_xor` CHECK((`citations`.`person_id` is not null) + (`citations`.`family_id` is not null) + (`citations`.`event_id` is not null) = 1),
	CONSTRAINT `citations_quality_range` CHECK(`citations`.`quality` between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE `repositories` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`website` text,
	`notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `repositories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sources` (
	`id` varchar(64) NOT NULL,
	`tree_id` varchar(64) NOT NULL,
	`repository_id` varchar(64),
	`title` text NOT NULL,
	`author` text,
	`publication` text,
	`call_number` text,
	`text_excerpt` text,
	`url` text,
	`gedcom_xref` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `sources_id` PRIMARY KEY(`id`),
	CONSTRAINT `sources_gedcom_xref_key` UNIQUE(`tree_id`,`gedcom_xref`)
);
--> statement-breakpoint
CREATE TABLE `schema_migrations` (
	`version` varchar(191) NOT NULL,
	`applied_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `schema_migrations_version` PRIMARY KEY(`version`)
);
--> statement-breakpoint
CREATE TABLE `trees` (
	`id` varchar(64) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`logo_data` text,
	`default_locale` text NOT NULL DEFAULT ('ru'),
	`calendar_token` varchar(64) NOT NULL,
	`created_by` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `trees_id` PRIMARY KEY(`id`),
	CONSTRAINT `trees_slug_key` UNIQUE(`slug`),
	CONSTRAINT `trees_calendar_token_key` UNIQUE(`calendar_token`)
);
--> statement-breakpoint
ALTER TABLE `api_key` ADD CONSTRAINT `api_key_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `two_factor` ADD CONSTRAINT `two_factor_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_type_code_event_types_code_fk` FOREIGN KEY (`type_code`) REFERENCES `event_types`(`code`) ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_person_fk` FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_family_fk` FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `families` ADD CONSTRAINT `families_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `families` ADD CONSTRAINT `families_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `families` ADD CONSTRAINT `families_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `family_children` ADD CONSTRAINT `family_children_family_fk` FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `family_children` ADD CONSTRAINT `family_children_person_fk` FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `family_partners` ADD CONSTRAINT `family_partners_family_fk` FOREIGN KEY (`tree_id`,`family_id`) REFERENCES `families`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `family_partners` ADD CONSTRAINT `family_partners_person_fk` FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_invited_by_users_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_accepted_by_users_id_fk` FOREIGN KEY (`accepted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `media_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `media_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `media_uploaded_by_users_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_media_id_media_id_fk` FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_person_id_persons_id_fk` FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_family_id_families_id_fk` FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_links` ADD CONSTRAINT `media_links_source_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_people` ADD CONSTRAINT `media_people_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_people` ADD CONSTRAINT `media_people_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_people` ADD CONSTRAINT `media_people_tree_id_media_id_fkey` FOREIGN KEY (`tree_id`,`media_id`) REFERENCES `media`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_people` ADD CONSTRAINT `media_people_tree_id_person_id_fkey` FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_variants` ADD CONSTRAINT `media_variants_media_id_media_id_fk` FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tree_members` ADD CONSTRAINT `tree_members_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tree_members` ADD CONSTRAINT `tree_members_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tree_members` ADD CONSTRAINT `tree_members_self_person_id_persons_id_fk` FOREIGN KEY (`self_person_id`) REFERENCES `persons`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tree_members` ADD CONSTRAINT `tree_members_invited_by_users_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_person_id_persons_id_fk` FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_family_id_families_id_fk` FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_source_id_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_media_id_media_id_fk` FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notes` ADD CONSTRAINT `notes_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `person_xrefs` ADD CONSTRAINT `person_xrefs_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `person_xrefs` ADD CONSTRAINT `person_xrefs_tree_id_person_id_fkey` FOREIGN KEY (`tree_id`,`person_id`) REFERENCES `persons`(`tree_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `person_names` ADD CONSTRAINT `person_names_person_id_persons_id_fk` FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `persons_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `persons_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `persons_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `persons_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `places` ADD CONSTRAINT `places_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `places` ADD CONSTRAINT `places_parent_id_places_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `places`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `citations` ADD CONSTRAINT `citations_source_id_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `citations` ADD CONSTRAINT `citations_person_id_persons_id_fk` FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `citations` ADD CONSTRAINT `citations_family_id_families_id_fk` FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `citations` ADD CONSTRAINT `citations_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `repositories` ADD CONSTRAINT `repositories_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sources` ADD CONSTRAINT `sources_tree_id_trees_id_fk` FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sources` ADD CONSTRAINT `sources_repository_id_repositories_id_fk` FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `trees` ADD CONSTRAINT `trees_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `api_key_user_idx` ON `api_key` (`user_id`);--> statement-breakpoint
CREATE INDEX `audit_log_tree_created_idx` ON `audit_log` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_log_entity_idx` ON `audit_log` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_log_user_idx` ON `audit_log` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `accounts_user_id_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `twoFactor_secret_idx` ON `two_factor` (`secret`);--> statement-breakpoint
CREATE INDEX `twoFactor_userId_idx` ON `two_factor` (`user_id`);--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);--> statement-breakpoint
CREATE INDEX `events_person_type_idx` ON `events` (`person_id`,`type_code`);--> statement-breakpoint
CREATE INDEX `events_family_type_idx` ON `events` (`family_id`,`type_code`);--> statement-breakpoint
CREATE INDEX `events_tree_sort_date_idx` ON `events` (`tree_id`,`sort_date`);--> statement-breakpoint
CREATE INDEX `events_place_idx` ON `events` (`place_id`);--> statement-breakpoint
CREATE INDEX `families_tree_id_idx` ON `families` (`tree_id`);--> statement-breakpoint
CREATE INDEX `family_children_person_idx` ON `family_children` (`person_id`);--> statement-breakpoint
CREATE INDEX `family_children_tree_idx` ON `family_children` (`tree_id`);--> statement-breakpoint
CREATE INDEX `family_partners_person_idx` ON `family_partners` (`person_id`);--> statement-breakpoint
CREATE INDEX `family_partners_tree_idx` ON `family_partners` (`tree_id`);--> statement-breakpoint
CREATE INDEX `invitations_tree_idx` ON `invitations` (`tree_id`);--> statement-breakpoint
CREATE INDEX `invitations_email_idx` ON `invitations` (`email`);--> statement-breakpoint
CREATE INDEX `media_tree_idx` ON `media` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `media_place_idx` ON `media` (`place_id`);--> statement-breakpoint
CREATE INDEX `media_links_media_idx` ON `media_links` (`media_id`);--> statement-breakpoint
CREATE INDEX `media_links_person_idx` ON `media_links` (`person_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `media_links_family_idx` ON `media_links` (`family_id`);--> statement-breakpoint
CREATE INDEX `media_links_event_idx` ON `media_links` (`event_id`);--> statement-breakpoint
CREATE INDEX `media_links_place_idx` ON `media_links` (`place_id`);--> statement-breakpoint
CREATE INDEX `media_links_source_idx` ON `media_links` (`source_id`);--> statement-breakpoint
CREATE INDEX `media_people_person_idx` ON `media_people` (`person_id`);--> statement-breakpoint
CREATE INDEX `tree_members_user_idx` ON `tree_members` (`user_id`);--> statement-breakpoint
CREATE INDEX `notes_tree_idx` ON `notes` (`tree_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notes_person_idx` ON `notes` (`person_id`);--> statement-breakpoint
CREATE INDEX `notes_family_idx` ON `notes` (`family_id`);--> statement-breakpoint
CREATE INDEX `notes_event_idx` ON `notes` (`event_id`);--> statement-breakpoint
CREATE INDEX `notes_place_idx` ON `notes` (`place_id`);--> statement-breakpoint
CREATE INDEX `notes_source_idx` ON `notes` (`source_id`);--> statement-breakpoint
CREATE INDEX `notes_media_idx` ON `notes` (`media_id`);--> statement-breakpoint
CREATE INDEX `notifications_user_read_idx` ON `notifications` (`user_id`,`read_at`);--> statement-breakpoint
CREATE INDEX `notifications_user_created_idx` ON `notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `person_xrefs_person_idx` ON `person_xrefs` (`person_id`);--> statement-breakpoint
CREATE INDEX `person_names_person_id_idx` ON `person_names` (`person_id`);--> statement-breakpoint
CREATE INDEX `persons_tree_id_idx` ON `persons` (`tree_id`);--> statement-breakpoint
CREATE INDEX `persons_tree_sort_idx` ON `persons` (`tree_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `persons_trash_idx` ON `persons` (`tree_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `places_tree_id_idx` ON `places` (`tree_id`);--> statement-breakpoint
CREATE INDEX `places_parent_id_idx` ON `places` (`parent_id`);--> statement-breakpoint
CREATE INDEX `citations_source_idx` ON `citations` (`source_id`);--> statement-breakpoint
CREATE INDEX `citations_person_idx` ON `citations` (`person_id`);--> statement-breakpoint
CREATE INDEX `citations_event_idx` ON `citations` (`event_id`);--> statement-breakpoint
CREATE INDEX `citations_family_idx` ON `citations` (`family_id`);--> statement-breakpoint
CREATE INDEX `repositories_tree_idx` ON `repositories` (`tree_id`);--> statement-breakpoint
CREATE INDEX `sources_tree_idx` ON `sources` (`tree_id`);
CREATE VIEW parent_child AS
select
    fc.tree_id,
    fp.person_id as parent_id,
    fc.person_id as child_id,
    fc.family_id,
    fp.role as parent_role,
    fc.relation,
    coalesce(
        json_unquote(json_extract(fc.relation_by_partner, concat('$."', fp.person_id, '"'))),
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
    year(birth.date_start) as birth_year,
    bp.full_name as birth_place,
    death.id as death_event_id,
    death.date_start as death_date,
    death.date_end as death_date_end,
    death.date_qualifier as death_qualifier,
    death.date_precision as death_precision,
    death.date_original as death_original,
    year(death.date_start) as death_year,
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
    (select json_objectagg(concat(v.variant, '.', v.format), v.storage_key)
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

INSERT INTO `event_types` (`code`, `applies_to`, `has_value`, `is_vital`, `gedcom_tag`, `sort_order`, `is_custom`, `label_fallback`) VALUES
    ('birth', 'person', false, true, 'BIRT', 10, false, 'Birth'),
    ('christening', 'person', false, false, 'CHR', 20, false, 'Christening'),
    ('baptism', 'person', false, false, 'BAPM', 21, false, 'Baptism (adult)'),
    ('blessing', 'person', false, false, 'BLES', 22, false, 'Blessing'),
    ('circumcision', 'person', false, false, 'EVEN', 23, false, 'Circumcision'),
    ('adoption', 'person', false, true, 'ADOP', 30, false, 'Adoption'),
    ('naming', 'person', true, false, 'EVEN', 35, false, 'Naming'),
    ('bar_mitzvah', 'person', false, false, 'BARM', 40, false, 'Bar mitzvah'),
    ('bas_mitzvah', 'person', false, false, 'BASM', 41, false, 'Bat mitzvah'),
    ('first_communion', 'person', false, false, 'FCOM', 42, false, 'First communion'),
    ('confirmation', 'person', false, false, 'CONF', 43, false, 'Confirmation'),
    ('ordination', 'person', true, false, 'ORDN', 44, false, 'Ordination'),
    ('graduation', 'person', true, false, 'GRAD', 120, false, 'Graduation'),
    ('military_service', 'person', true, false, 'EVEN', 130, false, 'Military service'),
    ('military_award', 'person', true, false, 'EVEN', 131, false, 'Military award'),
    ('war_participation', 'person', true, false, 'EVEN', 132, false, 'War participation'),
    ('missing_in_action', 'person', false, false, 'EVEN', 133, false, 'Missing in action'),
    ('captivity', 'person', true, false, 'EVEN', 134, false, 'Captivity'),
    ('retirement', 'person', false, false, 'RETI', 140, false, 'Retirement'),
    ('emigration', 'person', false, false, 'EMIG', 150, false, 'Emigration'),
    ('immigration', 'person', false, false, 'IMMI', 151, false, 'Immigration'),
    ('naturalization', 'person', false, false, 'NATU', 152, false, 'Naturalization'),
    ('deportation', 'person', true, false, 'EVEN', 153, false, 'Deportation'),
    ('repression', 'person', true, false, 'EVEN', 160, false, 'Political repression'),
    ('rehabilitation', 'person', true, false, 'EVEN', 161, false, 'Rehabilitation'),
    ('name_change', 'person', true, false, 'EVEN', 170, false, 'Name change'),
    ('award', 'person', true, false, 'EVEN', 180, false, 'Award'),
    ('occupation', 'person', true, false, 'OCCU', 500, false, 'Occupation'),
    ('education', 'person', true, false, 'EDUC', 501, false, 'Education'),
    ('title', 'person', true, false, 'TITL', 502, false, 'Title or rank'),
    ('nationality', 'person', true, false, 'NATI', 503, false, 'Nationality'),
    ('religion', 'person', true, false, 'RELI', 504, false, 'Religion'),
    ('caste', 'person', true, false, 'CAST', 505, false, 'Caste or estate'),
    ('property', 'person', true, false, 'PROP', 506, false, 'Property'),
    ('physical_description', 'person', true, false, 'DSCR', 507, false, 'Physical description'),
    ('national_id', 'person', true, false, 'IDNO', 508, false, 'Identity document'),
    ('social_security', 'person', true, false, 'SSN', 509, false, 'Social security number'),
    ('marriages_count', 'person', true, false, 'NMR', 510, false, 'Number of marriages'),
    ('fact', 'person', true, false, 'FACT', 590, false, 'Fact'),
    ('residence', 'both', true, false, 'RESI', 300, false, 'Residence'),
    ('census', 'both', true, false, 'CENS', 310, false, 'Census'),
    ('children_count', 'both', true, false, 'NCHI', 520, false, 'Number of children'),
    ('event', 'both', true, false, 'EVEN', 600, false, 'Event'),
    ('engagement', 'family', false, false, 'ENGA', 200, false, 'Engagement'),
    ('marriage_bann', 'family', false, false, 'MARB', 201, false, 'Marriage banns'),
    ('marriage_contract', 'family', false, false, 'MARC', 202, false, 'Marriage contract'),
    ('marriage_license', 'family', false, false, 'MARL', 203, false, 'Marriage license'),
    ('marriage_settlement', 'family', false, false, 'MARS', 204, false, 'Marriage settlement'),
    ('marriage', 'family', false, true, 'MARR', 210, false, 'Marriage'),
    ('separation', 'family', false, false, 'EVEN', 220, false, 'Separation'),
    ('divorce_filed', 'family', false, false, 'DIVF', 230, false, 'Divorce filed'),
    ('divorce', 'family', false, true, 'DIV', 231, false, 'Divorce'),
    ('annulment', 'family', false, true, 'ANUL', 232, false, 'Annulment'),
    ('death', 'person', false, true, 'DEAT', 900, false, 'Death'),
    ('burial', 'person', false, true, 'BURI', 910, false, 'Burial'),
    ('cremation', 'person', false, false, 'CREM', 911, false, 'Cremation'),
    ('reburial', 'person', false, false, 'EVEN', 912, false, 'Reburial'),
    ('cause_of_death', 'person', true, false, 'EVEN', 913, false, 'Cause of death'),
    ('probate', 'person', false, false, 'PROB', 920, false, 'Probate'),
    ('will', 'person', false, false, 'WILL', 921, false, 'Will');

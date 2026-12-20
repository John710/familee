-- Older SQLite defaults wrote Unix milliseconds into Date columns declared in seconds.
-- Normalize only millisecond values from the supported lifetime of the app.
-- Explicit writes already expressed in seconds keep their values.
UPDATE accounts
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE api_key SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE app_locks SET updated_at = updated_at / 1000
WHERE updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE audit_log SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE citations
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE event_types SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE events
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE families
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE family_children SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE family_partners SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE invitations SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE media
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE media_links
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE media_people SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE media_variants SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE notes
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE notifications SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE person_names
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE person_xrefs SET created_at = created_at / 1000
WHERE created_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE persons
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE places
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE repositories
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE schema_migrations SET applied_at = applied_at / 1000
WHERE applied_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE sessions
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE sources
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE tree_members
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE trees
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE users
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;
--> statement-breakpoint
UPDATE verifications
SET created_at = CASE WHEN created_at BETWEEN 1000000000000 AND 253402300799999 THEN created_at / 1000 ELSE created_at END,
    updated_at = CASE WHEN updated_at BETWEEN 1000000000000 AND 253402300799999 THEN updated_at / 1000 ELSE updated_at END
WHERE created_at BETWEEN 1000000000000 AND 253402300799999
   OR updated_at BETWEEN 1000000000000 AND 253402300799999;

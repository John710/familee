ALTER TABLE users ADD COLUMN vapid_public_key text;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN vapid_private_key text;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN vapid_subject text;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN shoutrrr_url text;
--> statement-breakpoint
CREATE TABLE push_subscriptions (
    id text PRIMARY KEY NOT NULL,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint text NOT NULL,
    endpoint_hash text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX push_subscriptions_endpoint_hash_unique ON push_subscriptions(endpoint_hash);
--> statement-breakpoint
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions(user_id);

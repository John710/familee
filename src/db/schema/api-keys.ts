/**
 * Familee - API keys
 *
 * Mirrors the "API KEYS" block of db/migrations/0020_api_keys.sql.
 *
 * A key lets another app on the home network read the signed-in person's birthdays without a
 * browser session. The token itself is never stored, only its SHA-256 hash (token_hash); last4 is
 * kept so the profile page can name the key without knowing it.
 */

import { index, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { users } from "./auth";
import { familee } from "./enums";

export const apiKey = familee.table(
    "api_key",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),

        /** What the person called the key, for the list on the profile page. */
        name: text("name").notNull(),

        /** SHA-256 hex of the token the app sends as a bearer token. */
        tokenHash: text("token_hash").notNull(),

        /** The last four characters of the token, to tell them apart. */
        last4: text("last4"),

        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
            .notNull()
            .defaultNow(),
        lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: "date" }),
    },
    (t) => [
        uniqueIndex("api_key_token_hash_key").on(t.tokenHash),
        index("api_key_user_idx").on(t.userId),
    ],
);

export type ApiKey = typeof apiKey.$inferSelect;
export type NewApiKey = typeof apiKey.$inferInsert;

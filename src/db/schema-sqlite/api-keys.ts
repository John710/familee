import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Familee - API keys
 *
 * Mirrors the "API KEYS" block of db/migrations/0020_api_keys.sql.
 *
 * A key lets another app on the home network read the signed-in person's birthdays without a
 * browser session. The token itself is never stored, only its SHA-256 hash (token_hash); last4 is
 * kept so the profile page can name the key without knowing it.
 */

import { randomUUID } from "node:crypto";

import { users } from "./auth";

export const apiKey = sqliteTable(
    "api_key",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),

        /** What the person called the key, for the list on the profile page. */
        name: text("name").notNull(),

        /** SHA-256 hex of the token the app sends as a bearer token. */
        tokenHash: text("token_hash").notNull(),

        /** The last four characters of the token, to tell them apart. */
        last4: text("last4"),

        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        lastUsedAt: integer("last_used_at", { mode: "timestamp" }),
    },
    (t) => [
        uniqueIndex("api_key_token_hash_key").on(t.tokenHash),
        index("api_key_user_idx").on(t.userId),
    ],
);

export type ApiKey = typeof apiKey.$inferSelect;
export type NewApiKey = typeof apiKey.$inferInsert;

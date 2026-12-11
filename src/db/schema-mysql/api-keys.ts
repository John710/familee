import { sql } from "drizzle-orm";
import { datetime, index, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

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

export const apiKey = mysqlTable(
    "api_key",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        userId: varchar("user_id", { length: 191 })
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),

        /** What the person called the key, for the list on the profile page. */
        name: text("name").notNull(),

        /** SHA-256 hex of the token the app sends as a bearer token. */
        tokenHash: varchar("token_hash", { length: 191 }).notNull(),

        /** The last four characters of the token, to tell them apart. */
        last4: text("last4"),

        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        lastUsedAt: datetime("last_used_at", { mode: "date" }),
    },
    (t) => [
        uniqueIndex("api_key_token_hash_key").on(t.tokenHash),
        index("api_key_user_idx").on(t.userId),
    ],
);

export type ApiKey = typeof apiKey.$inferSelect;
export type NewApiKey = typeof apiKey.$inferInsert;

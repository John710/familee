import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
/**
 * Familee - database-backed leases
 *
 * Mirrors migration 0001 (db/migrations-sqlite): one row per lock a critical section
 * holds while it runs (see lib/db-lock.ts, the HomeHub pattern). The row is the
 * lock: the unique key admits one holder, the token names it, updated_at is its
 * heartbeat.
 */

export const appLocks = sqliteTable(
    "app_locks",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        /** The locked resource, bounded by lib/db-lock.ts (a hash past 191 chars). */
        lockKey: text("lock_key").notNull(),
        /** The holder's random token; only its owner may refresh or release the row. */
        token: text("token").notNull(),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        unique("app_locks_lock_key_key").on(t.lockKey),
        index("app_locks_updated_idx").on(t.updatedAt),
    ],
);

export type AppLock = typeof appLocks.$inferSelect;
export type NewAppLock = typeof appLocks.$inferInsert;

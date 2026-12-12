/**
 * Familee - database-backed leases
 *
 * Mirrors migration 0023: one row per lock a critical section holds while it runs
 * (see lib/db-lock.ts, the HomeHub pattern). The row is the lock: the unique key
 * admits one holder, the token names it, updated_at is its heartbeat.
 */

import { index, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { familee } from "./enums";

export const appLocks = familee.table(
    "app_locks",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        /** The locked resource, bounded by lib/db-lock.ts (a hash past 191 chars). */
        lockKey: text("lock_key").notNull(),
        /** The holder's random token; only its owner may refresh or release the row. */
        token: text("token").notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
            .notNull()
            .defaultNow(),
    },
    (t) => [
        unique("app_locks_lock_key_key").on(t.lockKey),
        index("app_locks_updated_idx").on(t.updatedAt),
    ],
);

export type AppLock = typeof appLocks.$inferSelect;
export type NewAppLock = typeof appLocks.$inferInsert;

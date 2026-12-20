import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Familee - notifications about tree activity
 *
 * Mirrors migration 0022: one row per recipient. Created by lib/notify.ts from the audit
 * writes of other members; read and marked read by /api/notifications.
 */

import { randomUUID } from "node:crypto";

import { users } from "./auth";

export const notifications = sqliteTable(
    "notifications",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        /** One of the source types of lib/notify-types.ts. */
        type: text("type").notNull(),
        /** The headline, localized for the recipient at creation time. */
        title: text("title").notNull(),
        /** The secondary line (the tree's title). */
        message: text("message").notNull(),
        /** The link target and facts the bell needs: {href, treeId, entityType, entityId}. */
        data: text("data", { mode: "json" }).notNull().default({}),
        readAt: integer("read_at", { mode: "timestamp" }),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        index("notifications_user_read_idx").on(t.userId, t.readAt),
        index("notifications_user_created_idx").on(t.userId, t.createdAt),
    ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

/** The endpoint digest provides the same unique key across SQL collations. */
export const pushSubscriptions = sqliteTable(
    "push_subscriptions",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        endpoint: text("endpoint").notNull(),
        endpointHash: text("endpoint_hash").notNull(),
        p256Dh: text("p256dh").notNull(),
        auth: text("auth").notNull(),
        createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    },
    (t) => [
        uniqueIndex("push_subscriptions_endpoint_hash_unique").on(t.endpointHash),
        index("push_subscriptions_user_idx").on(t.userId),
    ],
);

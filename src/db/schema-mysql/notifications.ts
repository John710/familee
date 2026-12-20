import { sql } from "drizzle-orm";
import {
    datetime,
    index,
    json,
    mysqlTable,
    text,
    uniqueIndex,
    varchar,
} from "drizzle-orm/mysql-core";

/**
 * Familee - notifications about tree activity
 *
 * Mirrors migration 0022: one row per recipient. Created by lib/notify.ts from the audit
 * writes of other members; read and marked read by /api/notifications.
 */

import { randomUUID } from "node:crypto";

import { users } from "./auth";

export const notifications = mysqlTable(
    "notifications",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        userId: varchar("user_id", { length: 191 })
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        /** One of the source types of lib/notify-types.ts. */
        type: text("type").notNull(),
        /** The headline, localized for the recipient at creation time. */
        title: text("title").notNull(),
        /** The secondary line (the tree's title). */
        message: text("message").notNull(),
        /** The link target and facts the bell needs: {href, treeId, entityType, entityId}. */
        data: json("data").notNull().default({}),
        readAt: datetime("read_at", { mode: "date" }),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        index("notifications_user_read_idx").on(t.userId, t.readAt),
        index("notifications_user_created_idx").on(t.userId, t.createdAt),
    ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

/** The endpoint digest provides the same unique key across SQL collations. */
export const pushSubscriptions = mysqlTable(
    "push_subscriptions",
    {
        id: varchar("id", { length: 64 }).primaryKey(),
        userId: varchar("user_id", { length: 191 })
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        endpoint: text("endpoint").notNull(),
        endpointHash: varchar("endpoint_hash", { length: 64 }).notNull(),
        p256Dh: text("p256dh").notNull(),
        auth: text("auth").notNull(),
        createdAt: datetime("created_at", { mode: "date" }).notNull(),
    },
    (t) => [
        uniqueIndex("push_subscriptions_endpoint_hash_unique").on(t.endpointHash),
        index("push_subscriptions_user_idx").on(t.userId),
    ],
);

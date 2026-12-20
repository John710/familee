/**
 * Familee - notifications about tree activity
 *
 * Mirrors migration 0022: one row per recipient. Created by lib/notify.ts from the audit
 * writes of other members; read and marked read by /api/notifications.
 */

import { index, jsonb, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

import { users } from "./auth";
import { familee } from "./enums";

export const notifications = familee.table(
    "notifications",
    {
        id: uuid("id").primaryKey().defaultRandom(),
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
        data: jsonb("data").notNull().default({}),
        readAt: timestamp("read_at", { withTimezone: true, mode: "date" }),
        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
            .notNull()
            .defaultNow(),
    },
    (t) => [
        index("notifications_user_read_idx").on(t.userId, t.readAt),
        index("notifications_user_created_idx").on(t.userId, t.createdAt.desc()),
    ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

/** The endpoint digest provides the same unique key across SQL collations. */
export const pushSubscriptions = familee.table(
    "push_subscriptions",
    {
        id: uuid("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        endpoint: text("endpoint").notNull(),
        endpointHash: varchar("endpoint_hash", { length: 64 }).notNull(),
        p256Dh: text("p256dh").notNull(),
        auth: text("auth").notNull(),
        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (t) => [
        uniqueIndex("push_subscriptions_endpoint_hash_unique").on(t.endpointHash),
        index("push_subscriptions_user_idx").on(t.userId),
    ],
);

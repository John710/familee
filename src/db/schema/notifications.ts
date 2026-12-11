/**
 * Familee - notifications about tree activity
 *
 * Mirrors migration 0022: one row per recipient. Created by lib/notify.ts from the audit
 * writes of other members; read and marked read by /api/notifications.
 */

import { index, jsonb, text, timestamp, uuid } from "drizzle-orm/pg-core";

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

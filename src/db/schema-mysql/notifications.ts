import { sql } from "drizzle-orm";
import { datetime, index, json, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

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

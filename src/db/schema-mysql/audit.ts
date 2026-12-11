import { sql } from "drizzle-orm";
import { bigint, datetime, index, json, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

/**
 * Familee - the audit log
 *
 * Mirrors the "AUDIT LOG" block of db/migrations/0000_init.sql: audit_log.
 *
 * changes keeps the diff as {"field": {"from": ..., "to": ...}}, which is
 * enough to undo an edit by hand.
 *
 * entity_id is deliberately text and not uuid: the log also receives rows
 * with a text key (users.id from better-auth, event_types.code).
 */

import { users } from "./auth";
import { auditActionEnum } from "./enums";
import { trees } from "./trees";

/** One field of a diff: the value before and after the edit. */
export type AuditChange = { from: unknown; to: unknown };

export const auditLog = mysqlTable(
    "audit_log",
    {
        id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),

        /** null - an action outside a tree: a sign-up, a role change. */
        treeId: varchar("tree_id", { length: 64 }).references(() => trees.id, {
            onDelete: "cascade",
        }),
        userId: varchar("user_id", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),

        action: auditActionEnum("action").notNull(),
        entityType: varchar("entity_type", { length: 191 }).notNull(),
        entityId: varchar("entity_id", { length: 191 }),
        changes: json("changes").$type<Record<string, AuditChange>>(),
        ipAddress: text("ip_address"),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        index("audit_log_tree_created_idx").on(t.treeId, t.createdAt),
        index("audit_log_entity_idx").on(t.entityType, t.entityId),
        index("audit_log_user_idx").on(t.userId, t.createdAt),
    ],
);

export type AuditLogRow = typeof auditLog.$inferSelect;
export type NewAuditLogRow = typeof auditLog.$inferInsert;

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, datetime, index, mysqlTable, text, unique, varchar } from "drizzle-orm/mysql-core";
/**
 * Familee - invitations
 *
 * Mirrors the "INVITATIONS" block of db/migrations/0003_invitations_and_living.sql.
 *
 * An account appears only through an invitation: public sign-up is closed. The
 * token from the link is never stored, only its SHA-256 hash (token_hash).
 */

import { users } from "./auth";
import { memberRoleEnum } from "./enums";
import { trees } from "./trees";

export const invitations = mysqlTable(
    "invitations",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),

        /** Only the account with this address can accept the invitation. */
        email: text("email").notNull(),

        /** The rights the new member gets. The owner role is never given by invitation. */
        role: memberRoleEnum("role").notNull().default("viewer"),

        /** SHA-256 hex of the token from the link. */
        tokenHash: text("token_hash").notNull(),

        invitedBy: varchar("invited_by", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),
        expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
        acceptedAt: datetime("accepted_at", { mode: "date" }),
        acceptedBy: varchar("accepted_by", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),
        /** A pending acceptance's reservation (lib/services/access.ts): set while the invitee's account is being created, cleared when it is consumed or released. */
        reservationToken: text("reservation_token"),
        reservedUntil: datetime("reserved_until", { mode: "date" }),
        revokedAt: datetime("revoked_at", { mode: "date" }),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("invitations_token_hash_key").on(t.tokenHash),
        check("invitations_email_lowercase", sql`${t.email} = lower(${t.email})`),
        check("invitations_role_not_owner", sql`${t.role} <> 'owner'`),
        check("invitations_expires_after_created", sql`${t.expiresAt} > ${t.createdAt}`),
        index("invitations_tree_idx").on(t.treeId),
        index("invitations_email_idx").on(t.email),
    ],
);

export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;

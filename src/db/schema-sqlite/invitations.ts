import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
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

export const invitations = sqliteTable(
    "invitations",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: text("tree_id")
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),

        /** Only the account with this address can accept the invitation. */
        email: text("email").notNull(),

        /** The rights the new member gets. The owner role is never given by invitation. */
        role: memberRoleEnum("role").notNull().default("viewer"),

        /** SHA-256 hex of the token from the link. */
        tokenHash: text("token_hash").notNull(),

        invitedBy: text("invited_by").references(() => users.id, { onDelete: "set null" }),
        expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
        acceptedAt: integer("accepted_at", { mode: "timestamp" }),
        acceptedBy: text("accepted_by").references(() => users.id, { onDelete: "set null" }),
        /** A pending acceptance's reservation (lib/services/access.ts): set while the invitee's account is being created, cleared when it is consumed or released. */
        reservationToken: text("reservation_token"),
        reservedUntil: integer("reserved_until", { mode: "timestamp" }),
        revokedAt: integer("revoked_at", { mode: "timestamp" }),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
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

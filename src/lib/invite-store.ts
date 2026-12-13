/** Familee adapter: hashed tree invitations, Date fields and UUID accounts. */
import { and, eq } from "drizzle-orm";
import { db, dialect, schema } from "@/db";
import { affectedRows } from "@/lib/db-result";
import {
    createInviteCreationGuard,
    createInviteLease,
    unreferencedUserWhere,
} from "@/lib/invite-lease";

export const invitationLease = createInviteLease<string, string>({
    columns: {
        id: schema.invitations.id,
        consumedAt: schema.invitations.acceptedAt,
        consumedBy: schema.invitations.acceptedBy,
        expiresAt: schema.invitations.expiresAt,
        revokedAt: schema.invitations.revokedAt,
        reservationToken: schema.invitations.reservationToken,
        reservedUntil: schema.invitations.reservedUntil,
    },
    time: (value) => new Date(value),
    update: (patch, where) =>
        db
            .update(schema.invitations)
            .set({
                reservationToken: patch.reservationToken,
                reservedUntil: patch.reservedUntil === null ? null : new Date(patch.reservedUntil),
                ...(patch.consumedAt === undefined
                    ? {}
                    : {
                          acceptedAt: patch.consumedAt === null ? null : new Date(patch.consumedAt),
                      }),
                ...(patch.consumedBy === undefined ? {} : { acceptedBy: patch.consumedBy }),
            })
            .where(where),
});

/** Only the UUID generated immediately before this app-owned INSERT can reach this cleanup. */
export async function discardNewAccount(userId: string, email: string): Promise<boolean> {
    return (
        affectedRows(
            await db
                .delete(schema.users)
                .where(
                    and(
                        eq(schema.users.email, email),
                        unreferencedUserWhere(schema.users.id, userId, schema, dialect),
                    ),
                ),
        ) > 0
    );
}

export const invitationCreationGuard = createInviteCreationGuard(invitationLease, {
    async matchesIdentity(userId, email) {
        const [row] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(and(eq(schema.users.id, userId), eq(schema.users.email, email)))
            .limit(1);
        return !!row;
    },
    async hasAuthority(userId) {
        const [accounts, sessions] = await Promise.all([
            db
                .select({ id: schema.accounts.id })
                .from(schema.accounts)
                .where(eq(schema.accounts.userId, userId))
                .limit(1),
            db
                .select({ id: schema.sessions.id })
                .from(schema.sessions)
                .where(eq(schema.sessions.userId, userId))
                .limit(1),
        ]);
        return accounts.length > 0 || sessions.length > 0;
    },
    discard: discardNewAccount,
});

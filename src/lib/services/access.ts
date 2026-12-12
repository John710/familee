/**
 * Familee - the first run and invitations
 *
 * Both are reachable without a session by design: the first-run setup happens before any account
 * exists, and an invitation is accepted by someone who has no account yet. Each checks its own
 * preconditions and returns a translation key on failure; it never throws to the browser. Called
 * from the route handlers POST /api/setup and POST /api/invite/[token].
 */

import { randomUUID } from "node:crypto";

import { and, eq, gt, isNull, lt, or } from "drizzle-orm";

import { db, schema } from "@/db";
import { AccountExistsError, createAccount, hasAnyAccount, SetupClosedError } from "@/lib/accounts";
import { writeAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { affectedRows } from "@/lib/db-result";
import { hashInvitationToken } from "@/lib/invitation-token";
import { getCurrentUser } from "@/lib/session";
import { normalizeEmail, validateName, validatePassword } from "@/lib/validation";

export type AccessResult =
    | { ok: true; email: string; slug?: string }
    | { ok: false; error: string; message?: string };

export async function setup(input: {
    name: string;
    email: string;
    password: string;
}): Promise<AccessResult> {
    if (await hasAnyAccount()) {
        return { ok: false, error: "auth.setupClosed" };
    }

    const email = normalizeEmail(input.email);
    if (!email) return { ok: false, error: "validation.invalidEmail" };

    const name = validateName(input.name);
    if (!name) return { ok: false, error: "validation.required" };

    const password = validatePassword(input.password);
    if (password !== null) return { ok: false, error: password };

    try {
        await createAccount({ email, name, password: input.password, setup: true });
        return { ok: true, email };
    } catch (error) {
        if (error instanceof SetupClosedError) {
            return { ok: false, error: "auth.setupClosed" };
        }
        if (error instanceof AccountExistsError) {
            return { ok: false, error: "auth.accountExists" };
        }
        throw error;
    }
}

export async function acceptInvitation(input: {
    token: string;
    name?: string;
    password?: string;
}): Promise<AccessResult> {
    const [invitation] = await db
        .select({
            id: schema.invitations.id,
            treeId: schema.invitations.treeId,
            slug: schema.trees.slug,
            email: schema.invitations.email,
            role: schema.invitations.role,
            expiresAt: schema.invitations.expiresAt,
            acceptedAt: schema.invitations.acceptedAt,
            revokedAt: schema.invitations.revokedAt,
        })
        .from(schema.invitations)
        .innerJoin(schema.trees, eq(schema.trees.id, schema.invitations.treeId))
        .where(eq(schema.invitations.tokenHash, hashInvitationToken(input.token)))
        .limit(1);

    if (!invitation) return { ok: false, error: "auth.invitationInvalid" };
    if (invitation.acceptedAt) return { ok: false, error: "auth.invitationUsed" };
    if (invitation.revokedAt) return { ok: false, error: "auth.invitationRevoked" };
    if (invitation.expiresAt.getTime() <= Date.now()) {
        return { ok: false, error: "auth.invitationExpired" };
    }

    let userId: string;
    /** Set while a new account is being created for this invitation (see below). */
    let reservationToken: string | null = null;
    const current = await getCurrentUser();

    if (current) {
        if (current.email !== invitation.email) {
            return { ok: false, error: "auth.invitationEmailMismatch" };
        }
        userId = current.id;
    } else {
        // Nobody is signed in: the invitee needs a new account, or has one already.
        const [existing] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(eq(schema.users.email, invitation.email))
            .limit(1);
        if (existing) return { ok: false, error: "auth.accountExists" };

        const name = validateName(input.name ?? "");
        if (!name) return { ok: false, error: "validation.required" };

        const passwordError = validatePassword(input.password ?? "");
        if (passwordError !== null) return { ok: false, error: passwordError };

        // Reserve the invitation BEFORE creating the account (the HomeHub pattern): the
        // conditional update holds the row for this acceptance only, so the loser of a
        // double accept sees invitationUsed here and never reaches account creation —
        // no orphan account without a membership. The reservation expires on its own
        // (two minutes) if this request dies holding it.
        reservationToken = randomUUID();
        const now = new Date();
        const reserved = await db
            .update(schema.invitations)
            .set({
                reservationToken,
                reservedUntil: new Date(now.getTime() + 120_000),
            })
            .where(
                and(
                    eq(schema.invitations.id, invitation.id),
                    isNull(schema.invitations.acceptedAt),
                    isNull(schema.invitations.revokedAt),
                    gt(schema.invitations.expiresAt, now),
                    or(
                        isNull(schema.invitations.reservationToken),
                        lt(schema.invitations.reservedUntil, now),
                    ),
                ),
            );
        if (affectedRows(reserved) === 0) return { ok: false, error: "auth.invitationUsed" };

        try {
            const user = await createAccount({
                email: invitation.email,
                name,
                password: input.password ?? "",
            });
            userId = user.id;
        } catch (error) {
            // Creation failed: hand the invitation back so the person can retry.
            await db
                .update(schema.invitations)
                .set({ reservationToken: null, reservedUntil: null })
                .where(
                    and(
                        eq(schema.invitations.id, invitation.id),
                        eq(schema.invitations.reservationToken, reservationToken),
                    ),
                );
            if (error instanceof AccountExistsError) {
                return { ok: false, error: "auth.accountExists" };
            }
            throw error;
        }
    }

    // Claim the invitation, then add the membership. The conditional update is the claim:
    // it touches the row only while the invitation is still pending (for a new account:
    // only while this request still holds the reservation), so a double click or a race
    // accepts it only once (the membership insert is on-conflict-do-nothing anyway).
    const claimResult = await db
        .update(schema.invitations)
        .set(
            reservationToken
                ? {
                      acceptedAt: new Date(),
                      acceptedBy: userId,
                      reservationToken: null,
                      reservedUntil: null,
                  }
                : { acceptedAt: new Date(), acceptedBy: userId },
        )
        .where(
            and(
                eq(schema.invitations.id, invitation.id),
                reservationToken
                    ? and(
                          eq(schema.invitations.reservationToken, reservationToken),
                          isNull(schema.invitations.acceptedAt),
                          isNull(schema.invitations.revokedAt),
                          gt(schema.invitations.expiresAt, new Date()),
                      )
                    : and(
                          isNull(schema.invitations.acceptedAt),
                          isNull(schema.invitations.revokedAt),
                          gt(schema.invitations.expiresAt, new Date()),
                      ),
            ),
        );
    const claimed = affectedRows(claimResult) > 0;

    if (claimed) {
        try {
            await db.insert(schema.treeMembers).values({
                treeId: invitation.treeId,
                userId,
                role: invitation.role,
            });
        } catch (error) {
            // Already a member (the claim above is the real guard; this is the backstop).
            if (!isUniqueViolation(error)) throw error;
        }
    }

    if (!claimed) return { ok: false, error: "auth.invitationUsed" };

    await writeAudit({
        treeId: invitation.treeId,
        userId,
        action: "create",
        entityType: "tree_member",
        entityId: userId,
    });

    return { ok: true, email: invitation.email, slug: invitation.slug };
}

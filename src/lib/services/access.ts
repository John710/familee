/**
 * Familee - the first run and invitations
 *
 * Both are reachable without a session by design: the first-run setup happens before any account
 * exists, and an invitation is accepted by someone who has no account yet. Each checks its own
 * preconditions and returns a translation key on failure; it never throws to the browser. Called
 * from the route handlers POST /api/setup and POST /api/invite/[token].
 */

import { and, eq, gt, isNull } from "drizzle-orm";

import { db, schema } from "@/db";
import { updateReturning } from "@/db/helpers";
import { AccountExistsError, createAccount, hasAnyAccount, SetupClosedError } from "@/lib/accounts";
import { writeAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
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

        try {
            const user = await createAccount({
                email: invitation.email,
                name,
                password: input.password ?? "",
            });
            userId = user.id;
        } catch (error) {
            if (error instanceof AccountExistsError) {
                return { ok: false, error: "auth.accountExists" };
            }
            throw error;
        }
    }

    // Claim the invitation, then add the membership. The conditional update is the claim:
    // it touches the row only while the invitation is still pending, so a double click or a
    // race accepts it only once (the membership insert is on-conflict-do-nothing anyway).
    const claimedRow = await updateReturning(
        schema.invitations,
        schema.invitations.id,
        invitation.id,
        { acceptedAt: new Date(), acceptedBy: userId },
        and(
            isNull(schema.invitations.acceptedAt),
            isNull(schema.invitations.revokedAt),
            gt(schema.invitations.expiresAt, new Date()),
        ),
    );
    const claimed = claimedRow !== undefined;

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

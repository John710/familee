/**
 * Familee - the first run and invitations
 *
 * Both are reachable without a session by design: the first-run setup happens before any account
 * exists, and an invitation is accepted by someone who has no account yet. Each checks its own
 * preconditions and returns a translation key on failure; it never throws to the browser. Called
 * from the route handlers POST /api/setup and POST /api/invite/[token].
 */

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { isAccountLogin, matchesInvitationEmail, normalizeAccountEmail } from "@/lib/account-login";
import {
    AccountExistsError,
    AccountLoginTakenError,
    createAccount,
    hasAnyAccount,
    SetupClosedError,
} from "@/lib/accounts";
import { writeAudit } from "@/lib/audit";
import { hashInvitationToken } from "@/lib/invitation-token";
import type { InviteCreation } from "@/lib/invite-lease";
import { invitationCreationGuard, invitationLease } from "@/lib/invite-store";
import { getCurrentUser } from "@/lib/session";
import { isUniqueViolation } from "@/lib/sql-errors";
import { validateName, validatePassword } from "@/lib/validation";

class InvitationLeaseLostError extends Error {}

export type AccessResult =
    { ok: true; email: string; slug?: string } | { ok: false; error: string; message?: string };

export async function setup(input: {
    name: string;
    username: string;
    email: string;
    password: string;
}): Promise<AccessResult> {
    if (await hasAnyAccount()) {
        return { ok: false, error: "auth.setupClosed" };
    }

    const email = normalizeAccountEmail(input.email);
    if (!email) return { ok: false, error: "registration.invalidEmail" };
    if (!isAccountLogin(input.username)) return { ok: false, error: "registration.invalidLogin" };

    const name = validateName(input.name);
    if (!name) return { ok: false, error: "validation.required" };

    const password = validatePassword(input.password);
    if (password !== null) return { ok: false, error: password };

    try {
        await createAccount({
            email,
            username: input.username,
            name,
            password: input.password,
            setup: true,
        });
        return { ok: true, email };
    } catch (error) {
        if (error instanceof AccountLoginTakenError)
            return { ok: false, error: "registration.loginTaken" };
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
    username?: string;
    email?: string;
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
        if (!matchesInvitationEmail(invitation.email, current.email))
            return { ok: false, error: "registration.invitationEmailMismatch" };
        // Existing users also reserve: they cannot steal an active creation lease.
        const claim = await invitationLease.reserve(invitation.id);
        if (!claim) return { ok: false, error: "auth.invitationUsed" };
        if (!(await invitationLease.commit(claim, current.id))) {
            await invitationLease.release(claim);
            return { ok: false, error: "auth.invitationUsed" };
        }
        userId = current.id;
    } else {
        const [existing] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(eq(schema.users.email, invitation.email))
            .limit(1);
        if (existing) return { ok: false, error: "auth.accountExists" };
        const name = validateName(input.name ?? "");
        if (!name) return { ok: false, error: "validation.required" };
        if (!matchesInvitationEmail(invitation.email, input.email ?? ""))
            return { ok: false, error: "registration.invitationEmailMismatch" };
        const username = input.username ?? "";
        if (!isAccountLogin(username)) return { ok: false, error: "registration.invalidLogin" };
        const passwordError = validatePassword(input.password ?? "");
        if (passwordError !== null) return { ok: false, error: passwordError };
        const claim = await invitationLease.reserve(invitation.id);
        if (!claim) return { ok: false, error: "auth.invitationUsed" };
        const state: InviteCreation<string, string> = { claim, identity: invitation.email };
        try {
            const user = await createAccount({
                email: invitation.email,
                username,
                name,
                password: input.password ?? "",
                beforeCredentials: async (created) => {
                    if (!(await invitationCreationGuard.fence(state, created.id))) {
                        throw new InvitationLeaseLostError();
                    }
                },
            });
            userId = user.id;
            if (!(await invitationCreationGuard.settle(state)))
                return { ok: false, error: "auth.invitationUsed" };
        } catch (error) {
            await invitationCreationGuard.settle(state);
            if (error instanceof AccountLoginTakenError)
                return { ok: false, error: "registration.loginTaken" };
            if (error instanceof InvitationLeaseLostError)
                return { ok: false, error: "auth.invitationUsed" };
            if (error instanceof AccountExistsError)
                return { ok: false, error: "auth.accountExists" };
            throw error;
        }
    }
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

    await writeAudit({
        treeId: invitation.treeId,
        userId,
        action: "create",
        entityType: "tree_member",
        entityId: userId,
    });

    return { ok: true, email: invitation.email, slug: invitation.slug };
}

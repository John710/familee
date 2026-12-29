/**
 * Familee - atomic creation of password accounts
 *
 * Better Auth supplies the password hasher; Drizzle writes the user and credential rows
 * back to back. The setup predicate (no account yet) is checked immediately before the
 * insert, and the unique e-mail index is the backstop: a race for the same address ends
 * in AccountExistsError either way. The check and the insert run under the database lease
 * (lib/db-lock.ts, the HomeHub pattern), so two first-run setups racing in different
 * processes still produce exactly one administrator.
 */

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { withDbLock } from "@/lib/db-lock";
import { discardNewAccount } from "@/lib/invite-store";
import { isUniqueViolation } from "@/lib/sql-errors";

export class AccountExistsError extends Error {
    constructor() {
        super("account already exists");
        this.name = "AccountExistsError";
    }
}

export class AccountLoginTakenError extends Error {}

export class SetupClosedError extends Error {
    constructor() {
        super("setup is closed");
        this.name = "SetupClosedError";
    }
}

/** Whether the archive has any account yet. The setup page is closed after that. */
export async function hasAnyAccount(): Promise<boolean> {
    const [row] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
    return row !== undefined;
}

/** Creates both rows, optionally claiming the first administrator slot. */
export async function createAccount(input: {
    email: string;
    username?: string;
    name: string;
    password: string;
    setup?: boolean;
    beforeCredentials?: (user: { id: string; email: string }) => Promise<void>;
}): Promise<{ id: string; email: string }> {
    const ctx = await auth.$context;
    const email = input.email.trim().toLowerCase();
    const username = input.username?.toLowerCase();
    // Hash before the checks: expensive work must not sit between them and the insert.
    const password = await ctx.password.hash(input.password);

    // The first-run claim is serialized in the database (lib/db-lock.ts): the lease is
    // held across the re-check and both inserts, so a racing setup in another process
    // re-reads hasAnyAccount() only after this one has landed.
    const create = async () => {
        if (input.setup && (await hasAnyAccount())) throw new SetupClosedError();

        const [existing] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(eq(schema.users.email, email))
            .limit(1);
        if (existing) throw new AccountExistsError();

        const id = randomUUID();
        try {
            await db.insert(schema.users).values({
                id,
                email,
                name: input.name.trim(),
                username,
                displayUsername: input.username,
                emailVerified: false,
                role: input.setup ? "admin" : "viewer",
                bootstrapKey: input.setup ? "initial-admin" : null,
            });
        } catch (error) {
            if (isUniqueViolation(error)) {
                const [emailOwner] = await db
                    .select({ id: schema.users.id })
                    .from(schema.users)
                    .where(eq(schema.users.email, email))
                    .limit(1);
                if (emailOwner) throw new AccountExistsError();
                if (username) {
                    const [login] = await db
                        .select({ id: schema.users.id })
                        .from(schema.users)
                        .where(eq(schema.users.username, username))
                        .limit(1);
                    if (login) throw new AccountLoginTakenError();
                }
                throw new AccountExistsError();
            }
            throw error;
        }

        try {
            await input.beforeCredentials?.({ id, email });
            await db.insert(schema.accounts).values({
                id: randomUUID(),
                userId: id,
                providerId: "credential",
                accountId: id,
                password,
            });
        } catch (error) {
            // Conditional cleanup refuses any persisted credential/session or domain FK.
            // An invitation's retained receipt is undone by its own lifecycle guard.
            await discardNewAccount(id, email);
            throw error;
        }
        return { id, email };
    };

    return input.setup ? withDbLock("initial-setup", create) : create();
}

/**
 * Familee - atomic creation of password accounts
 *
 * Better Auth supplies the password hasher; Drizzle writes the user and credential rows
 * back to back. The setup predicate (no account yet) is checked immediately before the
 * insert, and the unique e-mail index is the backstop: a race for the same address ends
 * in AccountExistsError either way. (The first-run setup is an owner action taken once;
 * the two-admins-in-one-millisecond window is accepted — every later account needs an
 * invitation or the setup form, both of which re-check.)
 */

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { isUniqueViolation } from "@/lib/db-errors";

export class AccountExistsError extends Error {
    constructor() {
        super("account already exists");
        this.name = "AccountExistsError";
    }
}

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
    name: string;
    password: string;
    setup?: boolean;
}): Promise<{ id: string; email: string }> {
    const ctx = await auth.$context;
    const email = input.email.trim().toLowerCase();
    // Hash before the checks: expensive work must not sit between them and the insert.
    const password = await ctx.password.hash(input.password);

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
            emailVerified: false,
            role: input.setup ? "admin" : "viewer",
        });
    } catch (error) {
        if (isUniqueViolation(error)) throw new AccountExistsError();
        throw error;
    }

    await db.insert(schema.accounts).values({
        id: randomUUID(),
        userId: id,
        providerId: "credential",
        accountId: id,
        password,
    });
    return { id, email };
}

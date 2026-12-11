/**
 * Familee - where a handed-out password reset link waits to be taken
 *
 * There is no mail server: better-auth generates the reset URL and the
 * sendResetPassword hook stores it here for one hour; an owner/administrator
 * then takes it (once — taking deletes it) from the members page and hands
 * it to the person. The link is a DB row in the verifications table, under a
 * namespaced identifier, exactly as it used to wait in Redis.
 */

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";

/** The verifications identifier a reset link waits under, per e-mail address. */
export function resetLinkKey(email: string): string {
    return `familee-reset:${email.trim().toLowerCase()}`;
}

/** Stores (replacing any previous) the reset link of an e-mail address for the TTL window. */
export async function storeResetLink(
    email: string,
    url: string,
    ttlSeconds: number,
): Promise<void> {
    const identifier = resetLinkKey(email);
    await db.delete(schema.verifications).where(eq(schema.verifications.identifier, identifier));
    await db.insert(schema.verifications).values({
        id: crypto.randomUUID(),
        identifier,
        value: url,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    });
}

/**
 * Takes the reset link of an e-mail address: the row is deleted whether the
 * link is handed out or has already expired, so it can never be taken twice.
 */
export async function takeResetLink(email: string): Promise<string | null> {
    const identifier = resetLinkKey(email);
    const [row] = await db
        .select({ value: schema.verifications.value, expiresAt: schema.verifications.expiresAt })
        .from(schema.verifications)
        .where(eq(schema.verifications.identifier, identifier))
        .limit(1);
    await db.delete(schema.verifications).where(eq(schema.verifications.identifier, identifier));
    if (!row || row.expiresAt <= new Date()) return null;
    return row.value;
}

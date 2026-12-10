/**
 * Familee - the tokens of the API keys and the check that turns one back into its owner
 *
 * A key is a random token. The database keeps only its SHA-256 hash, so a leaked table cannot be
 * turned into a working key. The raw token is shown to the person once, at creation. Another app
 * sends it as `Authorization: Bearer <key>`; authenticateApiKey() reads it, records the use and
 * returns the owning user, or null.
 */

import { createHash, randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/session";

/** The prefix that makes a key recognisable in a configuration file. */
const PREFIX = "fl_";

export function createApiKeyToken(): { token: string; tokenHash: string; last4: string } {
    const token = `${PREFIX}${randomBytes(32).toString("base64url")}`;
    return { token, tokenHash: hashApiKeyToken(token), last4: token.slice(-4) };
}

export function hashApiKeyToken(token: string): string {
    return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * The owner of the key in the Authorization header, or null. The token is never compared to a
 * stored value: only its hash is looked up, and the row's last_used_at is refreshed on the way.
 */
export async function authenticateApiKey(request: Request): Promise<CurrentUser | null> {
    const header = request.headers.get("authorization") ?? "";
    const match = /^Bearer\s+(.+)$/i.exec(header);
    const token = match?.[1]?.trim();
    if (!token) return null;

    const [row] = await db
        .select({
            keyId: schema.apiKey.id,
            id: schema.users.id,
            email: schema.users.email,
            name: schema.users.name,
            locale: schema.users.locale,
        })
        .from(schema.apiKey)
        .innerJoin(schema.users, eq(schema.users.id, schema.apiKey.userId))
        .where(eq(schema.apiKey.tokenHash, hashApiKeyToken(token)))
        .limit(1);
    if (!row) return null;

    await db
        .update(schema.apiKey)
        .set({ lastUsedAt: new Date() })
        .where(eq(schema.apiKey.id, row.keyId));

    return { id: row.id, email: row.email, name: row.name, locale: row.locale };
}

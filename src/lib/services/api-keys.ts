/**
 * Familee - managing the API keys of the signed-in person
 *
 * The list is read on the profile page; a key is created here (its token is returned to the caller
 * once and never stored) and revoked by its id. Everything is scoped to the owning user. Called
 * from the route handlers under src/app/api/profile/api-keys.
 */

import { and, desc, eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { deleteReturning } from "@/db/helpers";
import { createApiKeyToken } from "@/lib/api-keys";

export type ApiKeyListRow = {
    id: string;
    name: string;
    last4: string | null;
    createdAt: Date;
    lastUsedAt: Date | null;
};

export type ApiKeyCreateResult =
    | { ok: true; token: string }
    | { ok: false; error: string; message?: string };
export type ApiKeyRevokeResult = { ok: true } | { ok: false; error: string; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listApiKeys(userId: string): Promise<ApiKeyListRow[]> {
    return db
        .select({
            id: schema.apiKey.id,
            name: schema.apiKey.name,
            last4: schema.apiKey.last4,
            createdAt: schema.apiKey.createdAt,
            lastUsedAt: schema.apiKey.lastUsedAt,
        })
        .from(schema.apiKey)
        .where(eq(schema.apiKey.userId, userId))
        .orderBy(desc(schema.apiKey.createdAt));
}

export async function createApiKey(input: {
    userId: string;
    name: string;
}): Promise<ApiKeyCreateResult> {
    const name = input.name.trim();
    if (name === "") return { ok: false, error: "profile.apiKeys.nameRequired" };

    const { token, tokenHash, last4 } = createApiKeyToken();
    await db.insert(schema.apiKey).values({ userId: input.userId, name, tokenHash, last4 });
    // The token is returned once; only its hash stays in the database.
    return { ok: true, token };
}

export async function revokeApiKey(input: {
    userId: string;
    keyId: string;
}): Promise<ApiKeyRevokeResult> {
    if (!UUID.test(input.keyId)) return { ok: false, error: "common.notFound" };

    const deleted = await deleteReturning(
        schema.apiKey,
        schema.apiKey.id,
        input.keyId,
        eq(schema.apiKey.userId, input.userId),
    );
    if (!deleted) return { ok: false, error: "common.notFound" };

    return { ok: true };
}

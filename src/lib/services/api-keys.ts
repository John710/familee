/**
 * Familee - managing the API keys of the signed-in person
 *
 * The list serves the settings page and the shared profile transport. Creation and revocation
 * use the cookie-only handlers under src/app/api/profile/api-keys.
 */

import { desc, eq } from "drizzle-orm";

import { db, schema } from "@/db";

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


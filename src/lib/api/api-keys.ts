/**
 * Familee - the browser side of the API keys
 *
 * Runs in the browser and calls the route handlers under src/app/api/profile/api-keys.
 */

import { apiSend } from "@/lib/api/client";

export type ApiKeyCreateResult =
    | { ok: true; token: string }
    | { ok: false; error: string; message?: string };
export type ApiKeyRevokeResult = { ok: true } | { ok: false; error: string; message?: string };

export function createApiKeyAction(input: { name: string }): Promise<ApiKeyCreateResult> {
    return apiSend<ApiKeyCreateResult>("/api/profile/api-keys", "POST", input);
}

export function revokeApiKeyAction(input: { keyId: string }): Promise<ApiKeyRevokeResult> {
    return apiSend<ApiKeyRevokeResult>(`/api/profile/api-keys/${input.keyId}`, "DELETE");
}

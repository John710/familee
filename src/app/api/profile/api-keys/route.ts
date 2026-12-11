/**
 * Familee - route handler that creates an API key
 *
 * The browser calls it with `POST /api/profile/api-keys` and a `{ name }` body (see src/lib/api).
 * The response carries the token once; it is never stored in the clear.
 */

import { apiResult } from "@/i18n/server-messages";
import { createApiKey } from "@/lib/services/api-keys";
import { getCurrentUser } from "@/lib/session";

export async function POST(request: Request) {
    const user = await getCurrentUser();
    if (!user) return apiResult({ ok: false, error: "auth.needSignIn" });

    const body = (await request.json()) as { name?: string };
    return apiResult(await createApiKey({ userId: user.id, name: body.name ?? "" }));
}

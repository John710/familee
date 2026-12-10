/**
 * Familee - route handler that revokes an API key
 *
 * The browser calls it with `DELETE /api/profile/api-keys/<id>` (see src/lib/api). A key of another
 * person is answered like one that does not exist.
 */

import { revokeApiKey } from "@/lib/services/api-keys";
import { getCurrentUser } from "@/lib/session";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ keyId: string }> },
) {
    const user = await getCurrentUser();
    if (!user) return Response.json({ ok: false, error: "auth.needSignIn" });

    const { keyId } = await params;
    return Response.json(await revokeApiKey({ userId: user.id, keyId }));
}

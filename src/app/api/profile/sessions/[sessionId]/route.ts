/**
 * Familee - route handler that ends one session of the signed-in person
 *
 * The browser calls it with `DELETE /api/profile/sessions/<id>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { revokeSession } from "@/lib/services/sessions";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ sessionId: string }> },
) {
    const { sessionId } = await params;
    return apiResult(await revokeSession({ sessionId }));
}

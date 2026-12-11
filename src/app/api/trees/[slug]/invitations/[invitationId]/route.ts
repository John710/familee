/**
 * Familee - route handler that cancels a pending invitation
 *
 * The browser calls it with `DELETE /api/trees/<slug>/invitations/<id>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { revokeInvitation } from "@/lib/services/trees";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; invitationId: string }> },
) {
    const { slug, invitationId } = await params;
    return apiResult(await revokeInvitation({ slug, invitationId }));
}

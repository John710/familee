/**
 * Familee - route handler that removes a citation of a union's event
 *
 * The browser calls it with
 * `DELETE /api/trees/<slug>/families/<familyId>/events/<eventId>/citations/<citationId>`
 * (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteEventCitation } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; familyId: string; citationId: string }> },
) {
    const { slug, familyId, citationId } = await params;
    return apiResult(await deleteEventCitation({ slug, familyId, citationId }));
}

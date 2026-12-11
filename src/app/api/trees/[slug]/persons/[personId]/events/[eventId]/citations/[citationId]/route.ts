/**
 * Familee - route handler that removes a citation of a person's event
 *
 * The browser calls it with
 * `DELETE /api/trees/<slug>/persons/<personId>/events/<eventId>/citations/<citationId>`
 * (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteEventCitation } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    {
        params,
    }: { params: Promise<{ slug: string; personId: string; eventId: string; citationId: string }> },
) {
    const { slug, personId, citationId } = await params;
    return apiResult(await deleteEventCitation({ slug, personId, citationId }));
}

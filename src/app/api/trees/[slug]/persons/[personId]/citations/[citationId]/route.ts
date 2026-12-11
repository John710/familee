/**
 * Familee - route handler that removes a citation of a person
 *
 * The browser calls it with
 * `DELETE /api/trees/<slug>/persons/<personId>/citations/<citationId>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteCitation } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string; citationId: string }> },
) {
    const { slug, personId, citationId } = await params;
    return apiResult(await deleteCitation({ slug, personId, citationId }));
}

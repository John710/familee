/**
 * Familee - route handler that removes a source of the library
 *
 * The browser calls it with `DELETE /api/trees/<slug>/sources/<sourceId>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteSource } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; sourceId: string }> },
) {
    const { slug, sourceId } = await params;
    return apiResult(await deleteSource({ slug, id: sourceId }));
}

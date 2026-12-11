/**
 * Familee - route handler that removes a place of the library
 *
 * The browser calls it with `DELETE /api/trees/<slug>/places/<placeId>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deletePlace } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; placeId: string }> },
) {
    const { slug, placeId } = await params;
    return apiResult(await deletePlace({ slug, id: placeId }));
}

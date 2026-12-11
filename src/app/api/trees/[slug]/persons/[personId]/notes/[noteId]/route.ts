/**
 * Familee - route handler that removes a note of a person
 *
 * The browser calls it with
 * `DELETE /api/trees/<slug>/persons/<personId>/notes/<noteId>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteNote } from "@/lib/services/library";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string; noteId: string }> },
) {
    const { slug, personId, noteId } = await params;
    return apiResult(await deleteNote({ slug, personId, id: noteId }));
}

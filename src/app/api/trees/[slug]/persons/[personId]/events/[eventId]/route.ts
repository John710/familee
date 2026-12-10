/**
 * Familee - route handler that removes an other event of a person
 *
 * The browser calls it with `DELETE /api/trees/<slug>/persons/<personId>/events/<eventId>
 * (see src/lib/api).
 */

import { deleteEvent } from "@/lib/services/records";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string; eventId: string }> },
) {
    const { slug, personId, eventId } = await params;
    return Response.json(await deleteEvent({ slug, personId, eventId }));
}

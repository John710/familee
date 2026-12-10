/**
 * Familee - route handler that takes an event off a union
 *
 * The browser calls it with `DELETE /api/trees/<slug>/families/<familyId>/events/<eventId>`
 * (see src/lib/api).
 */

import { deleteFamilyEvent } from "@/lib/services/family-events";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; familyId: string; eventId: string }> },
) {
    const { slug, familyId, eventId } = await params;
    return Response.json(await deleteFamilyEvent({ slug, familyId, eventId }));
}

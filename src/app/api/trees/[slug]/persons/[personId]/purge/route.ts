/**
 * Familee - route handler that removes a person from the trash for good
 *
 * The browser calls it with `DELETE /api/trees/<slug>/persons/<personId>/purge` (see src/lib/api).
 */

import { purgePerson } from "@/lib/services/removal";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    return Response.json(await purgePerson({ slug, personId }));
}

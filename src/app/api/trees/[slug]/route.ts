/**
 * Familee - route handler that deletes a whole tree
 *
 * The owner types the tree's address to confirm; the browser calls it with
 * `DELETE /api/trees/<slug>` and a `{ confirmSlug }` body (see src/lib/api).
 */

import { deleteTree } from "@/lib/services/removal";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { confirmSlug?: string };
    return Response.json(await deleteTree({ slug, confirmSlug: body.confirmSlug ?? "" }));
}

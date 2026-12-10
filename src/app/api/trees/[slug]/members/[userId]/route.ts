/**
 * Familee - route handler for changing a member's role or revoking their access
 *
 * The browser calls it with `PATCH /api/trees/<slug>/members/<userId>` to change a role and
 * `DELETE` on the same address to remove the member (see src/lib/api).
 */

import { changeMemberRole, removeMember } from "@/lib/services/members";

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ slug: string; userId: string }> },
) {
    const { slug, userId } = await params;
    const body = (await request.json()) as { role?: string };
    return Response.json(await changeMemberRole({ slug, userId, role: body.role ?? "" }));
}

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; userId: string }> },
) {
    const { slug, userId } = await params;
    return Response.json(await removeMember({ slug, userId }));
}

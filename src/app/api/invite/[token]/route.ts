/**
 * Familee - route handler that accepts an invitation
 *
 * The browser calls it with `POST /api/invite/<token>` (see src/lib/api).
 */

import { acceptInvitation } from "@/lib/services/access";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const body = (await request.json()) as { name?: string; password?: string };
    return Response.json(
        await acceptInvitation({ token, name: body.name, password: body.password }),
    );
}

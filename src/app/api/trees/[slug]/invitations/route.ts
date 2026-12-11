/**
 * Familee - route handler that creates an invitation
 *
 * The browser calls it with `POST /api/trees/<slug>/invitations` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { createInvitation } from "@/lib/services/trees";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { email?: string; role?: string };
    return apiResult(
        await createInvitation({ slug, email: body.email ?? "", role: body.role ?? "" }),
    );
}

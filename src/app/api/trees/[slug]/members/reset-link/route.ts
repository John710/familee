/**
 * Familee - route handler that hands out a password reset link for a member
 *
 * The browser calls it with `POST /api/trees/<slug>/members/reset-link` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { issueResetLink } from "@/lib/services/reset";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { email?: string };
    return apiResult(await issueResetLink({ slug, email: body.email ?? "" }));
}

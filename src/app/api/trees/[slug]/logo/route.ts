/**
 * Familee - route handler for the logo of a tree
 *
 * The browser calls it with `PUT /api/trees/<slug>/logo` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { setTreeLogo } from "@/lib/services/logo";

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { dataUrl?: string | null };
    return apiResult(await setTreeLogo({ slug, dataUrl: body.dataUrl ?? null }));
}

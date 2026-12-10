/**
 * Familee - route handler for the logo of a tree
 *
 * The browser calls it with `PUT /api/trees/<slug>/logo` (see src/lib/api).
 */

import { setTreeLogo } from "@/lib/services/logo";

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { dataUrl?: string | null };
    return Response.json(await setTreeLogo({ slug, dataUrl: body.dataUrl ?? null }));
}

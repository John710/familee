/**
 * Familee - route handler for choosing which person of a tree is the signed-in person
 *
 * The browser calls it with `PUT /api/trees/<slug>/self` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { setSelfPerson } from "@/lib/services/profile";

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { personId?: string | null };
    return apiResult(await setSelfPerson({ slug, personId: body.personId ?? null }));
}

/**
 * Familee - route handler that adds a child to a union
 *
 * The browser calls it with `POST /api/trees/<slug>/unions/<familyId>/children` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { addChild } from "@/lib/services/unions";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; familyId: string }> },
) {
    const { slug, familyId } = await params;
    const body = (await request.json()) as { childId?: string; relation?: string };
    return apiResult(
        await addChild({
            slug,
            familyId,
            childId: body.childId ?? "",
            relation: body.relation ?? "",
        }),
    );
}

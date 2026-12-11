/**
 * Familee - route handler that attaches a source to a union's event (a citation)
 *
 * The browser calls it with
 * `POST /api/trees/<slug>/families/<familyId>/events/<eventId>/citations` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveEventCitation } from "@/lib/services/library";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; familyId: string; eventId: string }> },
) {
    const { slug, familyId, eventId } = await params;
    const body = (await request.json()) as {
        sourceId?: string;
        page?: string;
        textExcerpt?: string;
    };
    return apiResult(
        await saveEventCitation({
            slug,
            familyId,
            eventId,
            sourceId: body.sourceId ?? "",
            page: body.page ?? "",
            textExcerpt: body.textExcerpt ?? "",
        }),
    );
}

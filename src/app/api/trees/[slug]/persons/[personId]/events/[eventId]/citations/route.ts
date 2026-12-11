/**
 * Familee - route handler that attaches a source to a person's event (a citation)
 *
 * The browser calls it with
 * `POST /api/trees/<slug>/persons/<personId>/events/<eventId>/citations` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveEventCitation } from "@/lib/services/library";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string; eventId: string }> },
) {
    const { slug, personId, eventId } = await params;
    const body = (await request.json()) as {
        sourceId?: string;
        page?: string;
        textExcerpt?: string;
    };
    return apiResult(
        await saveEventCitation({
            slug,
            personId,
            eventId,
            sourceId: body.sourceId ?? "",
            page: body.page ?? "",
            textExcerpt: body.textExcerpt ?? "",
        }),
    );
}

/**
 * Familee - route handler that attaches a source to a person (a citation)
 *
 * The browser calls it with `POST /api/trees/<slug>/persons/<personId>/citations` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveCitation } from "@/lib/services/library";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    const body = (await request.json()) as {
        sourceId?: string;
        page?: string;
        textExcerpt?: string;
    };
    return apiResult(
        await saveCitation({
            slug,
            personId,
            sourceId: body.sourceId ?? "",
            page: body.page ?? "",
            textExcerpt: body.textExcerpt ?? "",
        }),
    );
}

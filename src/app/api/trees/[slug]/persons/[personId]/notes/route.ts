/**
 * Familee - route handler that adds or corrects a note (story) of a person
 *
 * The browser calls it with `POST /api/trees/<slug>/persons/<personId>/notes` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveNote } from "@/lib/services/library";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    const body = (await request.json()) as {
        id?: string | null;
        title?: string;
        body?: string;
    };
    return apiResult(
        await saveNote({
            slug,
            personId,
            id: body.id ?? null,
            title: body.title ?? "",
            body: body.body ?? "",
        }),
    );
}

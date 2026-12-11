/**
 * Familee - route handler that adds or corrects a source of the library
 *
 * The browser calls it with `POST /api/trees/<slug>/sources` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveSource } from "@/lib/services/library";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as {
        id?: string | null;
        title?: string;
        author?: string;
        publication?: string;
        url?: string;
        textExcerpt?: string;
    };
    return apiResult(
        await saveSource({
            slug,
            id: body.id ?? null,
            title: body.title ?? "",
            author: body.author ?? "",
            publication: body.publication ?? "",
            url: body.url ?? "",
            textExcerpt: body.textExcerpt ?? "",
        }),
    );
}

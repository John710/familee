/**
 * Familee - route handler that merges two records of the same person, place or source
 *
 * The browser calls it with `POST /api/trees/<slug>/merge` and a `{ kind, keepId, dropId }` body
 * (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { mergePersons, mergeRecord } from "@/lib/services/merge";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as {
        kind?: string;
        keepId?: string;
        dropId?: string;
    };
    const input = { slug, keepId: body.keepId ?? "", dropId: body.dropId ?? "" };

    if (body.kind === "person") return apiResult(await mergePersons(input));
    if (body.kind === "place") return apiResult(await mergeRecord("place", input));
    if (body.kind === "source") return apiResult(await mergeRecord("source", input));
    return apiResult({ ok: false, error: "errors.generic" });
}

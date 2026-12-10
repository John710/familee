/**
 * Familee - route handler for the writes of the library (places, sources, citations, notes)
 *
 * One address for the library of a tree; the body names the operation (`action`). The browser calls
 * it with `POST /api/trees/<slug>/library` (see src/lib/api). The checks live in the service.
 */

import {
    deleteCitation,
    deleteEventCitation,
    deleteNote,
    deletePlace,
    deleteSource,
    saveCitation,
    saveEventCitation,
    saveNote,
    savePlace,
    saveSource,
} from "@/lib/services/library";

type Body = {
    action?: string;
    // place
    id?: string | null;
    name?: string;
    kind?: string;
    parentId?: string | null;
    notes?: string;
    latitude?: string;
    longitude?: string;
    // source
    title?: string;
    author?: string;
    publication?: string;
    url?: string;
    textExcerpt?: string;
    // citation
    personId?: string;
    sourceId?: string;
    page?: string;
    familyId?: string;
    eventId?: string;
    citationId?: string;
    // note
    body?: string;
};

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as Body;

    switch (body.action) {
        case "savePlace":
            return Response.json(
                await savePlace({
                    slug,
                    id: body.id ?? null,
                    name: body.name ?? "",
                    kind: body.kind ?? "",
                    parentId: body.parentId ?? null,
                    notes: body.notes ?? "",
                    latitude: body.latitude ?? "",
                    longitude: body.longitude ?? "",
                }),
            );
        case "deletePlace":
            return Response.json(await deletePlace({ slug, id: body.id ?? "" }));
        case "saveSource":
            return Response.json(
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
        case "deleteSource":
            return Response.json(await deleteSource({ slug, id: body.id ?? "" }));
        case "saveCitation":
            return Response.json(
                await saveCitation({
                    slug,
                    personId: body.personId ?? "",
                    sourceId: body.sourceId ?? "",
                    page: body.page ?? "",
                    textExcerpt: body.textExcerpt ?? "",
                }),
            );
        case "deleteCitation":
            return Response.json(
                await deleteCitation({
                    slug,
                    personId: body.personId ?? "",
                    citationId: body.citationId ?? "",
                }),
            );
        case "saveEventCitation":
            return Response.json(
                await saveEventCitation({
                    slug,
                    personId: body.personId,
                    familyId: body.familyId,
                    eventId: body.eventId ?? "",
                    sourceId: body.sourceId ?? "",
                    page: body.page ?? "",
                    textExcerpt: body.textExcerpt ?? "",
                }),
            );
        case "deleteEventCitation":
            return Response.json(
                await deleteEventCitation({
                    slug,
                    personId: body.personId,
                    familyId: body.familyId,
                    citationId: body.citationId ?? "",
                }),
            );
        case "saveNote":
            return Response.json(
                await saveNote({
                    slug,
                    personId: body.personId ?? "",
                    id: body.id ?? null,
                    title: body.title ?? "",
                    body: body.body ?? "",
                }),
            );
        case "deleteNote":
            return Response.json(
                await deleteNote({
                    slug,
                    personId: body.personId ?? "",
                    id: body.id ?? "",
                }),
            );
        default:
            return Response.json({ ok: false, error: "errors.generic" });
    }
}

/**
 * Familee - route handler for the writes of the photograph album and the gallery
 *
 * One address for the media of a tree; the body names the operation (`action`). The browser calls
 * it with `POST /api/trees/<slug>/media/<mediaId>` (see src/lib/api). The checks live in the
 * service; the photograph must belong to this tree.
 */

import type { PhotoCrop } from "@/lib/photo-crop";
import {
    deleteLooseMedia,
    movePersonPhoto,
    removeEventPhotoLink,
    removePersonPhotoLink,
    setMediaDate,
    setPersonMainPhoto,
    setPersonPhotoCaption,
    setPersonPortraitCrop,
    tagMediaPeople,
} from "@/lib/services/photos";

type Body = {
    action?: string;
    personId?: string;
    eventId?: string;
    caption?: string;
    delta?: number;
    date?: string | null;
    personIds?: string[];
    crop?: PhotoCrop | null;
};

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; mediaId: string }> },
) {
    const { slug, mediaId } = await params;
    const body = (await request.json()) as Body;

    switch (body.action) {
        case "deleteLoose":
            return Response.json(await deleteLooseMedia({ slug, mediaId }));
        case "setMain":
            return Response.json(
                await setPersonMainPhoto({ slug, personId: body.personId ?? "", mediaId }),
            );
        case "removePerson":
            return Response.json(
                await removePersonPhotoLink({ slug, personId: body.personId ?? "", mediaId }),
            );
        case "removeEvent":
            return Response.json(
                await removeEventPhotoLink({ slug, eventId: body.eventId ?? "", mediaId }),
            );
        case "portraitCrop":
            return Response.json(
                await setPersonPortraitCrop({
                    slug,
                    personId: body.personId ?? "",
                    mediaId,
                    crop: body.crop ?? null,
                }),
            );
        case "caption":
            return Response.json(
                await setPersonPhotoCaption({
                    slug,
                    personId: body.personId ?? "",
                    mediaId,
                    caption: body.caption ?? "",
                }),
            );
        case "move":
            return Response.json(
                await movePersonPhoto({
                    slug,
                    personId: body.personId ?? "",
                    mediaId,
                    delta: body.delta ?? 0,
                }),
            );
        case "date":
            return Response.json(await setMediaDate({ slug, mediaId, date: body.date ?? null }));
        case "tags":
            return Response.json(
                await tagMediaPeople({ slug, mediaId, personIds: body.personIds ?? [] }),
            );
        default:
            return Response.json({ ok: false, error: "media.errors.failed" });
    }
}

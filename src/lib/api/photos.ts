/**
 * Familee - the browser side of the photograph album and the gallery
 *
 * Runs in the browser and calls the route handler POST /api/trees/<slug>/media/<mediaId>, naming the
 * operation with the `action` field.
 */

import { apiSend } from "@/lib/api/client";
import type { PhotoCrop } from "@/lib/photo-crop";
import type { PhotoResult } from "@/lib/services/photos";

export type { PhotoResult };

function media(path: string, body: Record<string, unknown>): Promise<PhotoResult> {
    return apiSend<PhotoResult>(path, "POST", body);
}

export function deleteLooseMediaAction(input: {
    slug: string;
    mediaId: string;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, { action: "deleteLoose" });
}

export function setMainPhotoAction(input: {
    slug: string;
    personId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "setMain",
        personId: input.personId,
    });
}

export function removePersonPhotoAction(input: {
    slug: string;
    personId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "removePerson",
        personId: input.personId,
    });
}

export function removeEventPhotoAction(input: {
    slug: string;
    eventId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "removeEvent",
        eventId: input.eventId,
    });
}

export function setPortraitCropAction(input: {
    slug: string;
    personId: string;
    mediaId: string;
    crop: PhotoCrop | null;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "portraitCrop",
        personId: input.personId,
        crop: input.crop,
    });
}

export function setPhotoCaptionAction(input: {
    slug: string;
    personId: string;
    mediaId: string;
    caption: string;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "caption",
        personId: input.personId,
        caption: input.caption,
    });
}

export function movePhotoAction(input: {
    slug: string;
    personId: string;
    mediaId: string;
    delta: number;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "move",
        personId: input.personId,
        delta: input.delta,
    });
}

export function setPhotoDateAction(input: {
    slug: string;
    mediaId: string;
    date: string | null;
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "date",
        date: input.date,
    });
}

export function tagPhotoPeopleAction(input: {
    slug: string;
    mediaId: string;
    personIds: string[];
}): Promise<PhotoResult> {
    return media(`/api/trees/${input.slug}/media/${input.mediaId}`, {
        action: "tags",
        personIds: input.personIds,
    });
}

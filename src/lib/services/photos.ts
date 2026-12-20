/**
 * Familee - choosing the main photograph of a person and taking photographs off a person
 *
 * Both need the editor role or higher in the tree. The photograph must belong to the same tree and
 * be in the person's album; the checks are repeated here, not only in the page. Called from the
 * route handler POST src/app/api/trees/[slug]/media/[mediaId], which switches on the `action` in
 * the body.
 */

import { writeAudit } from "@/lib/audit";
import { deleteLooseMediaData } from "@/lib/deletion";
import { removeMediaFiles } from "@/lib/media-storage";
import { normalizeCrop } from "@/lib/photo-crop";
import type { PhotoCrop } from "@/lib/photo-queries";
import {
    movePhoto,
    removePersonPhoto,
    removePhotoLink,
    setMainPhoto,
    setPhotoCaption,
    setPhotoDate,
    setPhotoPeople,
    setPortraitCrop,
} from "@/lib/photos";
import { atLeast, type MemberRole } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export type PhotoResult = { ok: true } | { ok: false; error: string; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function editorAccess(
    slug: string,
): Promise<
    { ok: true; treeId: string; userId: string } | { ok: false; error: string; message?: string }
> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };

    const access = await getTreeAccess(slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "editor")) {
        return { ok: false, error: "auth.noPermission" };
    }
    return { ok: true, treeId: access.treeId, userId: user.id };
}

/**
 * Deletes a file that nothing points at any more (the gallery's "outside the albums" section). The
 * rows go in one transaction that refuses a file with a link, a tag or a note; the files on the
 * volume go after it has committed, like in the purge of a person, so a failure never leaves a row
 * without its file.
 */
export async function deleteLooseMedia(input: {
    slug: string;
    mediaId: string;
}): Promise<PhotoResult> {
    if (!UUID.test(input.mediaId)) return { ok: false, error: "media.errors.failed" };
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const removed = await deleteLooseMediaData(access.treeId, input.mediaId);
    if (removed === null) return { ok: false, error: "media.errors.failed" };
    if (removed === "attached") return { ok: false, error: "media.errors.attached" };
    await removeMediaFiles(removed.keys);

    await writeAudit({
        treeId: access.treeId,
        userId: access.userId,
        action: "delete",
        entityType: "media",
        entityId: input.mediaId,
        changes: { file: { from: removed.name, to: null } },
    });
    return { ok: true };
}

export async function setPersonMainPhoto(input: {
    slug: string;
    personId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    if (!UUID.test(input.personId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await setMainPhoto({
        treeId: access.treeId,
        personId: input.personId,
        mediaId: input.mediaId,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

export async function removePersonPhotoLink(input: {
    slug: string;
    personId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    if (!UUID.test(input.personId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await removePersonPhoto({
        treeId: access.treeId,
        personId: input.personId,
        mediaId: input.mediaId,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

export async function removeEventPhotoLink(input: {
    slug: string;
    eventId: string;
    mediaId: string;
}): Promise<PhotoResult> {
    if (!UUID.test(input.eventId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await removePhotoLink({
        treeId: access.treeId,
        target: { eventId: input.eventId },
        mediaId: input.mediaId,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** The crop must lie inside the picture and keep the square the card shows; null clears it. */
export async function setPersonPortraitCrop(input: {
    slug: string;
    personId: string;
    mediaId: string;
    crop: PhotoCrop | null;
}): Promise<PhotoResult> {
    if (!UUID.test(input.personId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    // Rounded to the column's five decimals and pulled inside the picture, so the CHECK on
    // media_links cannot refuse what the editor's floating point produced.
    const crop = input.crop ? normalizeCrop(input.crop) : null;
    if (input.crop && !crop) return { ok: false, error: "media.errors.failed" };

    const result = await setPortraitCrop({
        treeId: access.treeId,
        personId: input.personId,
        mediaId: input.mediaId,
        crop,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** Writes what stands under one photograph of an album; an empty line clears the caption. */
export async function setPersonPhotoCaption(input: {
    slug: string;
    personId: string;
    mediaId: string;
    caption: string;
}): Promise<PhotoResult> {
    if (!UUID.test(input.personId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await setPhotoCaption({
        treeId: access.treeId,
        personId: input.personId,
        mediaId: input.mediaId,
        caption: input.caption,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** Moves one photograph of an album one place; the main one stays first. */
export async function movePersonPhoto(input: {
    slug: string;
    personId: string;
    mediaId: string;
    delta: number;
}): Promise<PhotoResult> {
    if (!UUID.test(input.personId) || !UUID.test(input.mediaId)) {
        return { ok: false, error: "media.errors.failed" };
    }
    if (input.delta !== -1 && input.delta !== 1) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await movePhoto({
        treeId: access.treeId,
        personId: input.personId,
        mediaId: input.mediaId,
        delta: input.delta,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** Writes the day a photograph was taken; an empty value clears it. */
export async function setMediaDate(input: {
    slug: string;
    mediaId: string;
    date: string | null;
}): Promise<PhotoResult> {
    if (!UUID.test(input.mediaId)) return { ok: false, error: "media.errors.failed" };
    if (input.date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await setPhotoDate({
        treeId: access.treeId,
        mediaId: input.mediaId,
        date: input.date,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** Sets who is in a photograph. The tags are replaced whole, so the caller sends them all. */
export async function tagMediaPeople(input: {
    slug: string;
    mediaId: string;
    personIds: string[];
}): Promise<PhotoResult> {
    if (!UUID.test(input.mediaId)) return { ok: false, error: "media.errors.failed" };
    if (!input.personIds.every((personId) => UUID.test(personId))) {
        return { ok: false, error: "media.errors.failed" };
    }
    const access = await editorAccess(input.slug);
    if (!access.ok) return access;

    const result = await setPhotoPeople({
        treeId: access.treeId,
        mediaId: input.mediaId,
        personIds: input.personIds,
        userId: access.userId,
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
}

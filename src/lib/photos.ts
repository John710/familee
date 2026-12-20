/** Photo mutations retain tree ownership, membership, link and portrait invariants. */

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { deleteReturning } from "@/db/helpers";
import { writeAudit } from "@/lib/audit";
import { isDay } from "@/lib/day";
import { storeMedia } from "@/lib/media-ingestion";
import { capFilename } from "@/lib/media-kind";
import type { PhotoCrop } from "@/lib/photo-queries";
import { isUniqueViolation } from "@/lib/sql-errors";

export type PhotoError =
    | "media.errors.unsupported"
    | "media.errors.failed"
    | "media.errors.duplicate"
    | "validation.invalidDate"
    | "members.notMember"
    | "person.notFound"
    | "event.notFound";

/** Writes what stands under one photograph in one person's album; an empty caption clears it. */
export async function setPhotoCaption(input: {
    treeId: string;
    personId: string;
    mediaId: string;
    caption: string;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    if (!(await personInTree(input.treeId, input.personId))) {
        return { ok: false, error: "person.notFound" };
    }

    const [link] = await db
        .select({ id: schema.mediaLinks.id, caption: schema.mediaLinks.caption })
        .from(schema.mediaLinks)
        .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
        .where(
            and(
                eq(schema.mediaLinks.mediaId, input.mediaId),
                eq(schema.mediaLinks.personId, input.personId),
                eq(schema.media.treeId, input.treeId),
            ),
        )
        .limit(1);
    if (!link) return { ok: false, error: "media.errors.failed" };

    const caption = input.caption.trim() === "" ? null : input.caption.trim().slice(0, 500);

    await db
        .update(schema.mediaLinks)
        .set({ caption, updatedAt: new Date() })
        .where(eq(schema.mediaLinks.id, link.id));

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "person_photo",
        entityId: input.personId,
        changes: { caption: { from: link.caption, to: caption } },
    });
    return { ok: true };
}

/**
 * Writes the day a photograph was taken. The date lives on the picture itself, not on one album, so
 * the same correction reaches every card that shows it. An empty value clears it: most scanned
 * pictures have no Exif date at all, and a wrong one is worse than none.
 */
export async function setPhotoDate(input: {
    treeId: string;
    mediaId: string;
    /** "2007-04-21", or null to clear the date. */
    date: string | null;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    if (input.date !== null && !isDay(input.date)) {
        return { ok: false, error: "validation.invalidDate" };
    }

    const [photo] = await db
        .select({ id: schema.media.id, takenStart: schema.media.takenStart })
        .from(schema.media)
        .where(and(eq(schema.media.id, input.mediaId), eq(schema.media.treeId, input.treeId)))
        .limit(1);
    if (!photo) return { ok: false, error: "media.errors.failed" };

    await db
        .update(schema.media)
        .set({ takenStart: input.date, takenPrecision: "day", updatedAt: new Date() })
        .where(eq(schema.media.id, photo.id));

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "photo",
        entityId: photo.id,
        changes: { takenStart: { from: photo.takenStart, to: input.date } },
    });
    return { ok: true };
}

/**
 * Moves one photograph of an album one place towards the front or the back. The main photograph
 * stays where it is - the order is rewritten for the whole album, so two photographs that carry the
 * same sort order from before still end up in a defined order.
 */
export async function movePhoto(input: {
    treeId: string;
    personId: string;
    mediaId: string;
    /** -1 towards the front, 1 towards the back. */
    delta: number;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    const rows = await db
        .select({
            id: schema.mediaLinks.id,
            mediaId: schema.mediaLinks.mediaId,
            isPrimary: schema.mediaLinks.isPrimary,
        })
        .from(schema.mediaLinks)
        .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
        .where(
            and(
                eq(schema.mediaLinks.personId, input.personId),
                eq(schema.media.treeId, input.treeId),
            ),
        )
        .orderBy(
            desc(schema.mediaLinks.isPrimary),
            asc(schema.mediaLinks.sortOrder),
            asc(schema.mediaLinks.createdAt),
        );

    const index = rows.findIndex((row) => row.mediaId === input.mediaId);
    if (index < 0) return { ok: false, error: "media.errors.failed" };

    // The main photograph is always the first; the others move below it.
    const floor = rows[0]?.isPrimary ? 1 : 0;
    const target = Math.min(Math.max(index + input.delta, floor), rows.length - 1);
    if (target === index) return { ok: true };

    const order = [...rows];
    const [moved] = order.splice(index, 1);
    if (!moved) return { ok: false, error: "media.errors.failed" };
    order.splice(target, 0, moved);

    for (const [position, row] of order.entries()) {
        await db
            .update(schema.mediaLinks)
            .set({ sortOrder: position, updatedAt: new Date() })
            .where(eq(schema.mediaLinks.id, row.id));
    }

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "person_photo",
        entityId: input.personId,
        changes: { order: { from: index, to: target } },
    });
    return { ok: true };
}

/**
 * Sets who is in a photograph. The tags are replaced whole, so the caller sends the people who
 * should be there and nothing else; a person who is not in the tree, or is in its trash, is
 * refused. The photograph itself is not touched - tagging is not an album link.
 */
export async function setPhotoPeople(input: {
    treeId: string;
    mediaId: string;
    personIds: string[];
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    const [photo] = await db
        .select({ id: schema.media.id })
        .from(schema.media)
        .where(and(eq(schema.media.id, input.mediaId), eq(schema.media.treeId, input.treeId)))
        .limit(1);
    if (!photo) return { ok: false, error: "media.errors.failed" };

    const wanted = [...new Set(input.personIds)].slice(0, 200);
    if (wanted.length > 0) {
        const live = await db
            .select({ id: schema.persons.id })
            .from(schema.persons)
            .where(
                and(
                    eq(schema.persons.treeId, input.treeId),
                    isNull(schema.persons.deletedAt),
                    inArray(schema.persons.id, wanted),
                ),
            );
        if (live.length !== wanted.length) return { ok: false, error: "person.notFound" };
    }

    const before = await db
        .select({ personId: schema.mediaPeople.personId })
        .from(schema.mediaPeople)
        .where(
            and(
                eq(schema.mediaPeople.treeId, input.treeId),
                eq(schema.mediaPeople.mediaId, input.mediaId),
            ),
        );

    await db
        .delete(schema.mediaPeople)
        .where(
            and(
                eq(schema.mediaPeople.treeId, input.treeId),
                eq(schema.mediaPeople.mediaId, input.mediaId),
            ),
        );
    if (wanted.length > 0) {
        await db.insert(schema.mediaPeople).values(
            wanted.map((personId) => ({
                treeId: input.treeId,
                mediaId: input.mediaId,
                personId,
                createdBy: input.userId,
            })),
        );
    }

    const list = (ids: string[]) => (ids.length > 0 ? ids.join(", ") : null);
    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "photo_people",
        entityId: input.mediaId,
        changes: { people: { from: list(before.map((row) => row.personId)), to: list(wanted) } },
    });
    return { ok: true };
}

/**
 * Sets the part of the main photograph that the card shows, or clears it (null). The crop is
 * stored on the person's link to the picture, so the same picture can be cut differently for
 * another person.
 */
export async function setPortraitCrop(input: {
    treeId: string;
    personId: string;
    mediaId: string;
    crop: PhotoCrop | null;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    if (!(await personInTree(input.treeId, input.personId))) {
        return { ok: false, error: "person.notFound" };
    }

    const [link] = await db
        .select({
            id: schema.mediaLinks.id,
            cropX: schema.mediaLinks.cropX,
            cropY: schema.mediaLinks.cropY,
            cropW: schema.mediaLinks.cropW,
            cropH: schema.mediaLinks.cropH,
        })
        .from(schema.mediaLinks)
        .where(
            and(
                eq(schema.mediaLinks.mediaId, input.mediaId),
                eq(schema.mediaLinks.personId, input.personId),
            ),
        )
        .limit(1);
    if (!link) return { ok: false, error: "media.errors.failed" };

    await db
        .update(schema.mediaLinks)
        .set({
            cropX: input.crop?.x ?? null,
            cropY: input.crop?.y ?? null,
            cropW: input.crop?.w ?? null,
            cropH: input.crop?.h ?? null,
            updatedAt: new Date(),
        })
        .where(eq(schema.mediaLinks.id, link.id));

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "person_photo",
        entityId: input.personId,
        changes: {
            crop: {
                from: cropText(link.cropX, link.cropY, link.cropW, link.cropH),
                to: input.crop
                    ? cropText(input.crop.x, input.crop.y, input.crop.w, input.crop.h)
                    : null,
            },
        },
    });
    return { ok: true };
}

async function personInTree(treeId: string, personId: string): Promise<boolean> {
    const [row] = await db
        .select({ id: schema.persons.id })
        .from(schema.persons)
        .where(
            and(
                eq(schema.persons.id, personId),
                eq(schema.persons.treeId, treeId),
                isNull(schema.persons.deletedAt),
            ),
        )
        .limit(1);
    return row !== undefined;
}

/**
 * Whether an event of this tree is still shown. An event belongs to a person or to a union, and
 * either way the subject must not have gone to the trash: a photograph would otherwise be added to
 * something no page shows any more (a union is hidden once all of its partners are deleted, see
 * migration 0012). The subject xor guarantees exactly one of the two subqueries can match.
 */
async function eventInTree(treeId: string, eventId: string): Promise<boolean> {
    const [row] = await db
        .select({ id: schema.events.id })
        .from(schema.events)
        .where(
            sql`${schema.events.id} = ${eventId}
                and ${schema.events.treeId} = ${treeId}
                and (
                    exists (select 1 from ${schema.persons}
                             where ${schema.persons.id} = ${schema.events.personId}
                               and ${schema.persons.deletedAt} is null)
                    or exists (select 1 from ${schema.familyPartners}
                               join ${schema.persons} on ${schema.persons.id} = ${schema.familyPartners.personId}
                               where ${schema.familyPartners.familyId} = ${schema.events.familyId}
                                 and ${schema.persons.deletedAt} is null)
                )`,
        )
        .limit(1);
    return row !== undefined;
}

/** Adds a photograph to a person. The same file again is only linked, not stored twice. */
export async function addPersonPhoto(input: {
    treeId: string;
    personId: string;
    userId: string;
    source: Buffer;
    originalFilename: string | null;
    /** The type the browser declared; only a hint for the kind table. */
    declaredType?: string | null;
}): Promise<{ ok: true; mediaId: string } | { ok: false; error: PhotoError }> {
    if (!(await personInTree(input.treeId, input.personId))) {
        return { ok: false, error: "person.notFound" };
    }

    const [mainLink] = await db
        .select({ id: schema.mediaLinks.id })
        .from(schema.mediaLinks)
        .where(
            and(
                eq(schema.mediaLinks.personId, input.personId),
                eq(schema.mediaLinks.isPrimary, true),
            ),
        )
        .limit(1);
    // Only a fast path: two uploads may pass it at once. The guarded insert below decides which
    // of them takes the one main place of the person.
    const noMain = mainLink === undefined;
    const originalFilename = capFilename(input.originalFilename);

    const stored = await storeMedia({ ...input, originalFilename });
    if (!stored.ok) return stored;

    // Only a media row of kind photo may become the portrait. The kind is the stored row's, not
    // the new file name's: the same bytes sent again under a .jpg name are still the document or
    // recording they were first filed as, and a document that arrives first stays a gallery file.
    const linked = await linkPhoto({
        mediaId: stored.mediaId,
        personId: input.personId,
        wantsMain: noMain && stored.kind === "photo",
    });
    if (!linked) return { ok: false, error: "media.errors.duplicate" };

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "create",
        entityType: "person_photo",
        entityId: input.personId,
        changes: {
            photo: { from: null, to: stored.mediaId },
            file: { from: null, to: originalFilename },
        },
    });

    if (!stored.existed) {
        await writeAudit({
            treeId: input.treeId,
            userId: input.userId,
            action: "create",
            entityType: "media",
            entityId: stored.mediaId,
            changes: { file: { from: null, to: originalFilename } },
        });
    }
    return { ok: true, mediaId: stored.mediaId };
}

/**
 * Links a photograph to a person, giving it the one main place when asked. The tree's partial
 * unique indexes allow one main photograph per person and one link of a file to a person, so two
 * uploads racing for the first place must not fail: the later one becomes a gallery photograph.
 * Returns false when the file is already in the person's album.
 */
async function linkPhoto(input: {
    mediaId: string;
    personId: string;
    wantsMain: boolean;
}): Promise<boolean> {
    const insert = async (isPrimary: boolean): Promise<boolean> => {
        try {
            await db.insert(schema.mediaLinks).values({
                id: randomUUID(),
                mediaId: input.mediaId,
                personId: input.personId,
                role: isPrimary ? "portrait" : "gallery",
                isPrimary,
            });
            return true;
        } catch (error) {
            if (isUniqueViolation(error)) return false;
            throw error;
        }
    };

    if (await insert(input.wantsMain)) return true;

    // Nothing was inserted: the file is either already linked, or another upload took the main
    // place. A second attempt as a gallery photograph tells the two apart.
    return insert(false);
}

/** Runs `run` again once after a unique-index race; a re-read of the links settles it. */
async function retryOnUniqueViolation<T>(run: () => Promise<T>): Promise<T> {
    try {
        return await run();
    } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        return run();
    }
}

/** Adds a photograph to an event (a document, a place, the event itself). */
export async function addEventPhoto(input: {
    treeId: string;
    eventId: string;
    userId: string;
    source: Buffer;
    originalFilename: string | null;
    /** The type the browser declared; only a hint for the kind table. */
    declaredType?: string | null;
}): Promise<{ ok: true; mediaId: string } | { ok: false; error: PhotoError }> {
    if (!(await eventInTree(input.treeId, input.eventId))) {
        return { ok: false, error: "event.notFound" };
    }

    const originalFilename = capFilename(input.originalFilename);
    const stored = await storeMedia({ ...input, originalFilename });
    if (!stored.ok) return stored;

    // The unique index media_links_media_event_key decides: two uploads of the same file to the
    // same event at once cannot both insert, so the database settles it and not a read that both
    // requests may pass. A refused insert means the file is already on that event.
    try {
        await db.insert(schema.mediaLinks).values({
            id: randomUUID(),
            mediaId: stored.mediaId,
            eventId: input.eventId,
            role: "document",
            isPrimary: false,
        });
    } catch (error) {
        if (isUniqueViolation(error)) return { ok: false, error: "media.errors.duplicate" };
        throw error;
    }

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "create",
        entityType: "event_photo",
        entityId: input.eventId,
        changes: {
            photo: { from: null, to: stored.mediaId },
            file: { from: null, to: originalFilename },
        },
    });

    if (!stored.existed) {
        await writeAudit({
            treeId: input.treeId,
            userId: input.userId,
            action: "create",
            entityType: "media",
            entityId: stored.mediaId,
            changes: { file: { from: null, to: originalFilename } },
        });
    }
    return { ok: true, mediaId: stored.mediaId };
}

/** Makes one photograph the main one of a person; the others stay in the album. */
export async function setMainPhoto(input: {
    treeId: string;
    personId: string;
    mediaId: string;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    if (!(await personInTree(input.treeId, input.personId))) {
        return { ok: false, error: "person.notFound" };
    }

    // A concurrent change of the main photograph may commit between the two updates below; the
    // unique index then refuses this one. Re-reading the links settles it, so it is tried again.
    const updated = await retryOnUniqueViolation(async () => {
        const [link] = await db
            .select({ id: schema.mediaLinks.id })
            .from(schema.mediaLinks)
            .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
            .where(
                and(
                    eq(schema.mediaLinks.mediaId, input.mediaId),
                    eq(schema.mediaLinks.personId, input.personId),
                    // Only a photograph may stand on the card; a document is never a portrait.
                    eq(schema.media.kind, "photo"),
                ),
            )
            .limit(1);
        if (!link) return null;

        const [previous] = await db
            .select({ mediaId: schema.mediaLinks.mediaId })
            .from(schema.mediaLinks)
            .where(
                and(
                    eq(schema.mediaLinks.personId, input.personId),
                    eq(schema.mediaLinks.isPrimary, true),
                ),
            )
            .limit(1);

        // Clear the old main photograph first: the index allows one per person at a time.
        await db
            .update(schema.mediaLinks)
            .set({ isPrimary: false, role: "gallery", updatedAt: new Date() })
            .where(
                and(
                    eq(schema.mediaLinks.personId, input.personId),
                    ne(schema.mediaLinks.id, link.id),
                ),
            );
        await db
            .update(schema.mediaLinks)
            .set({ isPrimary: true, role: "portrait", updatedAt: new Date() })
            .where(eq(schema.mediaLinks.id, link.id));
        return { previous: previous?.mediaId ?? null };
    });

    if (!updated) return { ok: false, error: "media.errors.failed" };

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "update",
        entityType: "person_photo",
        entityId: input.personId,
        changes:
            updated.previous === input.mediaId
                ? null
                : { main: { from: updated.previous, to: input.mediaId } },
    });
    return { ok: true };
}

/** A crop as the audit log shows it: the four fractions, or null when there is no crop. */
function cropText(
    x: number | null,
    y: number | null,
    w: number | null,
    h: number | null,
): string | null {
    if (x === null || y === null || w === null || h === null) return null;
    return `${Math.round(x * 100)}% · ${Math.round(y * 100)}% · ${Math.round(w * 100)}% · ${Math.round(h * 100)}%`;
}

/**
 * Takes a photograph off a person or an event. If it was the main photograph of a person, the
 * newest remaining one becomes the main one. The file itself stays in the tree, where the gallery
 * shows it as unattached: a broken link is not a reason to destroy the photograph or its notes.
 */
export async function removePhotoLink(input: {
    treeId: string;
    target: { personId: string } | { eventId: string };
    mediaId: string;
    userId: string;
}): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
    const targetMatches =
        "personId" in input.target
            ? and(
                  eq(schema.mediaLinks.personId, input.target.personId),
                  eq(schema.mediaLinks.mediaId, input.mediaId),
              )
            : and(
                  eq(schema.mediaLinks.eventId, input.target.eventId),
                  eq(schema.mediaLinks.mediaId, input.mediaId),
              );

    if ("personId" in input.target) {
        if (!(await personInTree(input.treeId, input.target.personId))) {
            return { ok: false, error: "person.notFound" };
        }
    } else if (!(await eventInTree(input.treeId, input.target.eventId))) {
        return { ok: false, error: "event.notFound" };
    }

    // The link goes; the file stays. The gallery of the tree lists it as unattached (see
    // listLooseMedia, where an editor can delete it), its notes and the tags of the people in it
    // keep their point, and deleting it for good stays a separate, deliberate act.
    const removed = await retryOnUniqueViolation(async () => {
        const [existing] = await db
            .select({ id: schema.mediaLinks.id, isPrimary: schema.mediaLinks.isPrimary })
            .from(schema.mediaLinks)
            .where(targetMatches)
            .limit(1);
        if (!existing) return false;

        const row = await deleteReturning(schema.mediaLinks, schema.mediaLinks.id, existing.id);
        if (!row) return false;

        if (row.isPrimary && "personId" in input.target) {
            const [next] = await db
                .select({ id: schema.mediaLinks.id })
                .from(schema.mediaLinks)
                .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
                .where(
                    and(
                        eq(schema.mediaLinks.personId, input.target.personId),
                        eq(schema.media.kind, "photo"),
                    ),
                )
                .orderBy(desc(schema.mediaLinks.createdAt))
                .limit(1);
            if (next) {
                await db
                    .update(schema.mediaLinks)
                    .set({ isPrimary: true, role: "portrait", updatedAt: new Date() })
                    .where(eq(schema.mediaLinks.id, next.id));
            }
        }

        return true;
    });

    if (!removed) return { ok: false, error: "media.errors.failed" };

    await writeAudit({
        treeId: input.treeId,
        userId: input.userId,
        action: "delete",
        entityType: "personId" in input.target ? "person_photo" : "event_photo",
        entityId: "personId" in input.target ? input.target.personId : input.target.eventId,
        changes: {
            photo: { from: input.mediaId, to: null },
        },
    });
    return { ok: true };
}

/** Takes a photograph off a person (the album). */
export async function removePersonPhoto(input: {
    treeId: string;
    personId: string;
    mediaId: string;
    userId: string;
}) {
    return removePhotoLink({
        treeId: input.treeId,
        target: { personId: input.personId },
        mediaId: input.mediaId,
        userId: input.userId,
    });
}

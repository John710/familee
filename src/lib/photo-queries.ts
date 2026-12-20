/** Photo and media read models; querying galleries never loads the upload processor. */
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MediaVariantName } from "@/lib/media-storage";

export type PhotoCrop = { x: number; y: number; w: number; h: number };

export type PersonPhoto = {
    mediaId: string;
    /** photo · document · audio · video · other. */
    kind: string;
    /** The type the archive serves the original as. */
    mimeType: string;
    /** The name the file came from, for a document the reader has to recognize. */
    originalFilename: string | null;
    isPrimary: boolean;
    width: number | null;
    height: number | null;
    /** The part of the picture shown on the card, as fractions of the picture. */
    crop: PhotoCrop | null;
    /** What was written under the photograph in this person's album; null when nothing was. */
    caption: string | null;
    /** The day the photograph was taken, as "2007-04-21"; null when the file did not say. */
    takenStart: string | null;
};

export type TreePhoto = {
    mediaId: string;
    /** photo · document · audio · video · other. */
    kind: string;
    mimeType: string;
    originalFilename: string | null;
    width: number | null;
    height: number | null;
    /** The day the photograph was taken, as "2007-04-21"; null when the file did not say. */
    takenStart: string | null;
    /**
     * What is written under the photograph, one entry per album that holds it: the same picture can
     * have a different caption on the card of a father and of a son.
     */
    captions: string[];
    /** Who is in the photograph, by the name the tree gives them (see media_people). */
    tagged: string[];
    /** The people and the events the photograph is attached to, by their names. */
    links: {
        personId: string | null;
        personName: string | null;
        eventId: string | null;
        /** The event's type code and its value, for the caption ("birth", "occupation"...). */
        eventType: string | null;
        eventValue: string | null;
    }[];
};

/** The photographs of a person, the main one first and the rest in the order set by hand. */
export async function listPersonPhotos(treeId: string, personId: string): Promise<PersonPhoto[]> {
    const rows = await db
        .select({
            mediaId: schema.media.id,
            kind: schema.media.kind,
            mimeType: schema.media.mimeType,
            originalFilename: schema.media.originalFilename,
            isPrimary: schema.mediaLinks.isPrimary,
            width: schema.media.width,
            height: schema.media.height,
            cropX: schema.mediaLinks.cropX,
            cropY: schema.mediaLinks.cropY,
            cropW: schema.mediaLinks.cropW,
            cropH: schema.mediaLinks.cropH,
            caption: schema.mediaLinks.caption,
            takenStart: schema.media.takenStart,
        })
        .from(schema.mediaLinks)
        .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
        .where(and(eq(schema.mediaLinks.personId, personId), eq(schema.media.treeId, treeId)))
        .orderBy(
            desc(schema.mediaLinks.isPrimary),
            asc(schema.mediaLinks.sortOrder),
            asc(schema.mediaLinks.createdAt),
        );

    return rows.map((row) => ({
        mediaId: row.mediaId,
        kind: row.kind,
        mimeType: row.mimeType,
        originalFilename: row.originalFilename,
        isPrimary: row.isPrimary,
        width: row.width,
        height: row.height,
        crop:
            row.cropX === null || row.cropY === null || row.cropW === null || row.cropH === null
                ? null
                : { x: row.cropX, y: row.cropY, w: row.cropW, h: row.cropH },
        caption: row.caption,
        takenStart: row.takenStart,
    }));
}

/** Who is in a photograph, as the album shows it. */
export type PhotoPerson = { personId: string; name: string | null };

/** Who is in each of these photographs, by the name the tree gives the people. */
export async function listPhotoPeople(
    treeId: string,
    mediaIds: string[],
): Promise<Map<string, PhotoPerson[]>> {
    const people = new Map<string, PhotoPerson[]>();
    if (mediaIds.length === 0) return people;

    const rows = await db
        .select({
            mediaId: schema.mediaPeople.mediaId,
            personId: schema.mediaPeople.personId,
            name: schema.personCards.fullName,
        })
        .from(schema.mediaPeople)
        .innerJoin(schema.personCards, eq(schema.personCards.personId, schema.mediaPeople.personId))
        .where(
            and(
                eq(schema.mediaPeople.treeId, treeId),
                inArray(schema.mediaPeople.mediaId, mediaIds),
            ),
        )
        .orderBy(asc(schema.personCards.fullName));

    for (const row of rows) {
        const entry = { personId: row.personId, name: row.name };
        const list = people.get(row.mediaId);
        if (list) list.push(entry);
        else people.set(row.mediaId, [entry]);
    }
    return people;
}

/** A file of an event. The caption is the one written at the event, not in an album. */
export type EventPhoto = {
    mediaId: string;
    /** photo · document · audio · video · other. */
    kind: string;
    mimeType: string;
    originalFilename: string | null;
    isPrimary: boolean;
    width: number | null;
    height: number | null;
    caption: string | null;
    /** The day the photograph was taken, as "2007-04-21"; null when the file did not say. */
    takenStart: string | null;
};

/** The files of an event, in the order they were added. */
export async function listEventPhotos(treeId: string, eventId: string): Promise<EventPhoto[]> {
    return db
        .select({
            mediaId: schema.media.id,
            kind: schema.media.kind,
            mimeType: schema.media.mimeType,
            originalFilename: schema.media.originalFilename,
            isPrimary: schema.mediaLinks.isPrimary,
            width: schema.media.width,
            height: schema.media.height,
            caption: schema.mediaLinks.caption,
            takenStart: schema.media.takenStart,
        })
        .from(schema.mediaLinks)
        .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
        .where(and(eq(schema.mediaLinks.eventId, eventId), eq(schema.media.treeId, treeId)))
        .orderBy(asc(schema.mediaLinks.createdAt));
}

/** Every file of a tree, newest first, with the people and events it is attached to. */
export async function listTreePhotos(treeId: string): Promise<TreePhoto[]> {
    const rows = await db
        .select({
            mediaId: schema.media.id,
            kind: schema.media.kind,
            mimeType: schema.media.mimeType,
            originalFilename: schema.media.originalFilename,
            width: schema.media.width,
            height: schema.media.height,
            createdAt: schema.media.createdAt,
            takenStart: schema.media.takenStart,
            caption: schema.mediaLinks.caption,
            personId: schema.mediaLinks.personId,
            eventId: schema.mediaLinks.eventId,
            eventType: schema.events.typeCode,
            eventValue: schema.events.value,
            eventPersonId: schema.events.personId,
        })
        .from(schema.media)
        .leftJoin(schema.mediaLinks, eq(schema.mediaLinks.mediaId, schema.media.id))
        .leftJoin(schema.events, eq(schema.events.id, schema.mediaLinks.eventId))
        .where(eq(schema.media.treeId, treeId))
        // The photographs whose day is known come first, newest of them leading; the rest - the
        // scans and the pictures of an unknown year - follow by the day they were uploaded.
        .orderBy(
            asc(isNull(schema.media.takenStart)),
            desc(schema.media.takenStart),
            desc(schema.media.createdAt),
        );

    // The names of the people, so that a photograph of an event names the person the event belongs to.
    const cards = await db
        .select({ personId: schema.personCards.personId, name: schema.personCards.fullName })
        .from(schema.personCards)
        .where(eq(schema.personCards.treeId, treeId));
    const nameOf = new Map(cards.map((card) => [card.personId, card.name]));

    const byId = new Map<string, TreePhoto>();
    for (const row of rows) {
        let photo = byId.get(row.mediaId);
        if (!photo) {
            photo = {
                mediaId: row.mediaId,
                kind: row.kind,
                mimeType: row.mimeType,
                originalFilename: row.originalFilename,
                width: row.width,
                height: row.height,
                takenStart: row.takenStart,
                captions: [],
                tagged: [],
                links: [],
            };
            byId.set(row.mediaId, photo);
        }
        if (row.caption && !photo.captions.includes(row.caption)) {
            photo.captions.push(row.caption);
        }
        if (row.personId || row.eventId) {
            // A photograph of an event is attributed to the person the event belongs to.
            const owner = row.eventId ? row.eventPersonId : row.personId;
            photo.links.push({
                personId: owner ?? null,
                personName: owner ? (nameOf.get(owner) ?? null) : null,
                eventId: row.eventId,
                eventType: row.eventType,
                eventValue: row.eventValue,
            });
        }
    }

    const tagged = await listPhotoPeople(treeId, [...byId.keys()]);
    for (const [mediaId, people] of tagged) {
        const photo = byId.get(mediaId);
        if (!photo) continue;
        photo.tagged = people.flatMap((person) => (person.name ? [person.name] : []));
    }
    return [...byId.values()];
}

/** A file of the tree, ready to be read: where it lies, what it is and how it is served. */
export type MediaFile = {
    key: string;
    /** The type the archive serves it as; for a photograph's variants, always a WebP. */
    mimeType: string;
    /** The name the file came from, offered to the browser when it saves it. */
    filename: string | null;
    byteSize: number;
};

/**
 * The file behind one address: a variant of a photograph, or the original of any file. A photograph
 * keeps three WebP variants; every other kind keeps a single copy, whose key is the media row
 * itself, so a document, a recording or a film is found without a variant row. Null when the file
 * is not there - the caller answers 404, the same as for a tree that does not exist.
 */
export async function findMediaFile(
    treeId: string,
    mediaId: string,
    variant: MediaVariantName,
): Promise<MediaFile | null> {
    const [mediaRow] = await db
        .select({
            storageKey: schema.media.storageKey,
            mimeType: schema.media.mimeType,
            filename: schema.media.originalFilename,
            byteSize: schema.media.byteSize,
        })
        .from(schema.media)
        .where(and(eq(schema.media.id, mediaId), eq(schema.media.treeId, treeId)))
        .limit(1);
    if (!mediaRow) return null;

    const [variantRow] = await db
        .select({ key: schema.mediaVariants.storageKey, byteSize: schema.mediaVariants.byteSize })
        .from(schema.mediaVariants)
        .where(
            and(
                eq(schema.mediaVariants.mediaId, mediaId),
                eq(schema.mediaVariants.variant, variant),
            ),
        )
        .limit(1);

    if (variantRow) {
        return {
            key: variantRow.key,
            // Every variant the pipeline writes is a WebP, whatever the original was.
            mimeType: "image/webp",
            filename: mediaRow.filename,
            // The size of the variant itself: a Range is measured against what is actually served.
            byteSize: variantRow.byteSize,
        };
    }

    // No variant: only the whole file itself is on offer (a document, a recording, a film).
    if (variant !== "original") return null;
    return {
        key: mediaRow.storageKey,
        mimeType: mediaRow.mimeType,
        filename: mediaRow.filename,
        byteSize: mediaRow.byteSize,
    };
}

/** A file that no person's album holds, as the gallery's "outside the albums" section shows it. */
export type LooseMedia = {
    mediaId: string;
    kind: string;
    mimeType: string;
    originalFilename: string | null;
    takenStart: string | null;
    /** Who is in the photograph, by name (the tags). */
    tagged: string[];
    /** The events of unions (and of anything else that is not a person) it is attached to. */
    events: { type: string; value: string | null }[];
    /** True when nothing at all points at the file, so an editor may delete it. */
    deletable: boolean;
};

/**
 * The files of a tree that appear in no person's album: those taken off their last album (the link
 * goes, the file stays), those uploaded and never attached, and those attached only to the event of
 * a union, a place or a source. Nothing else lists them, so without this they would be shown
 * nowhere and could never be cleaned up.
 */
export async function listLooseMedia(treeId: string): Promise<LooseMedia[]> {
    const rows = await db
        .select({
            mediaId: schema.media.id,
            kind: schema.media.kind,
            mimeType: schema.media.mimeType,
            originalFilename: schema.media.originalFilename,
            takenStart: schema.media.takenStart,
        })
        .from(schema.media)
        .where(
            sql`${schema.media.treeId} = ${treeId}
                and not exists (select 1 from ${schema.mediaLinks}
                                 left join ${schema.events} on ${schema.events.id} = ${schema.mediaLinks.eventId}
                                 where ${schema.mediaLinks.mediaId} = ${schema.media.id}
                                   and (${schema.mediaLinks.personId} is not null or ${schema.events.personId} is not null))`,
        )
        .orderBy(
            asc(isNull(schema.media.takenStart)),
            desc(schema.media.takenStart),
            desc(schema.media.createdAt),
        );
    if (rows.length === 0) return [];

    const ids = rows.map((row) => row.mediaId);
    const links = await db
        .select({
            mediaId: schema.mediaLinks.mediaId,
            eventType: schema.events.typeCode,
            eventValue: schema.events.value,
        })
        .from(schema.mediaLinks)
        .leftJoin(schema.events, eq(schema.events.id, schema.mediaLinks.eventId))
        .where(inArray(schema.mediaLinks.mediaId, ids));
    const tagRows = await db
        .select({ mediaId: schema.mediaPeople.mediaId })
        .from(schema.mediaPeople)
        .where(inArray(schema.mediaPeople.mediaId, ids));
    const noteRows = await db
        .select({ mediaId: schema.notes.mediaId })
        .from(schema.notes)
        .where(inArray(schema.notes.mediaId, ids));
    const names = await listPhotoPeople(treeId, ids);

    const linked = new Set(links.map((link) => link.mediaId));
    const tagged = new Set(tagRows.map((tag) => tag.mediaId));
    const noted = new Set(noteRows.map((note) => note.mediaId));

    return rows.map((row) => ({
        ...row,
        tagged: (names.get(row.mediaId) ?? []).flatMap((person) =>
            person.name ? [person.name] : [],
        ),
        events: links.flatMap((link) =>
            link.mediaId === row.mediaId && link.eventType
                ? [{ type: link.eventType, value: link.eventValue }]
                : [],
        ),
        deletable: !linked.has(row.mediaId) && !tagged.has(row.mediaId) && !noted.has(row.mediaId),
    }));
}

/**
 * Everything in a person's album: their own photographs, and the photographs of the events that
 * belong to them. A photograph can appear twice (once as the person's, once under an event).
 */
export async function listPersonAlbum(
    treeId: string,
    personId: string,
): Promise<
    {
        mediaId: string;
        kind: string;
        mimeType: string;
        originalFilename: string | null;
        eventType: string | null;
        eventValue: string | null;
        caption: string | null;
        takenStart: string | null;
    }[]
> {
    const own = await listPersonPhotos(treeId, personId);
    const events = await db
        .select({
            id: schema.events.id,
            typeCode: schema.events.typeCode,
            value: schema.events.value,
        })
        .from(schema.events)
        .where(and(eq(schema.events.treeId, treeId), eq(schema.events.personId, personId)))
        .orderBy(asc(schema.events.sortDate), asc(schema.events.createdAt));

    // The photographs of every event of the person, in one query instead of one per event.
    const eventRows =
        events.length === 0
            ? []
            : await db
                  .select({
                      eventId: schema.mediaLinks.eventId,
                      mediaId: schema.media.id,
                      kind: schema.media.kind,
                      mimeType: schema.media.mimeType,
                      originalFilename: schema.media.originalFilename,
                      caption: schema.mediaLinks.caption,
                      takenStart: schema.media.takenStart,
                  })
                  .from(schema.mediaLinks)
                  .innerJoin(schema.media, eq(schema.media.id, schema.mediaLinks.mediaId))
                  .where(
                      and(
                          eq(schema.media.treeId, treeId),
                          inArray(
                              schema.mediaLinks.eventId,
                              events.map((event) => event.id),
                          ),
                      ),
                  )
                  .orderBy(asc(schema.mediaLinks.createdAt));

    const eventPhotos = events.map((event) =>
        eventRows
            .filter((row) => row.eventId === event.id)
            .map((photo) => ({
                mediaId: photo.mediaId,
                kind: photo.kind,
                mimeType: photo.mimeType,
                originalFilename: photo.originalFilename,
                eventType: event.typeCode,
                eventValue: event.value,
                caption: photo.caption,
                takenStart: photo.takenStart,
            })),
    );

    return [
        ...own.map((photo) => ({
            mediaId: photo.mediaId,
            kind: photo.kind,
            mimeType: photo.mimeType,
            originalFilename: photo.originalFilename,
            eventType: null,
            eventValue: null,
            caption: photo.caption,
            takenStart: photo.takenStart,
        })),
        ...eventPhotos.flat(),
    ];
}

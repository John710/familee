/**
 * Familee - the merge work itself: moving everything of one record onto another.
 *
 * Ported from the PL/pgSQL functions familee.merge_persons / merge_places / merge_sources
 * (final versions in migration 0019) so the same code runs on every dialect — SQLite and
 * MySQL have no such functions. The steps and their order (including the fault fixes of
 * 0019) are kept; what the triggers used to guard (pedigree cycles, a person both partner
 * and child of one union) is checked here before the unions move. Errors are thrown with
 * the markers mergeErrorKey() already understands ("merge_self", "merge_not_found",
 * "pedigree cycle", "already a partner", "already a child").
 */

import { and, eq, inArray, ne } from "drizzle-orm";

import { db, schema } from "@/db";
import { refreshPlaceSubtree } from "@/lib/places-tree";

export type MergeSummary = {
    names?: number;
    events?: number;
    citations?: number;
    notes?: number;
    tags?: number;
    photos?: number;
    unions?: number;
    members?: number;
    media?: number;
    links?: number;
    children?: number;
};

const NAME_PARTS = [
    "type",
    "surname",
    "given",
    "patronymic",
    "prefix",
    "suffix",
    "nickname",
    "surnameAtBirth",
    "locale",
] as const;

type PersonNameRow = typeof schema.personNames.$inferSelect;

function sameName(a: PersonNameRow, b: PersonNameRow): boolean {
    return NAME_PARTS.every((part) => a[part] === b[part]);
}

const blank = (value: string | null) => value === null || value.trim() === "";

/**
 * The pedigree guard of the old triggers, on the graph after drop is relabelled keep:
 * the survivor must not become its own ancestor, nor partner and child of one union.
 */
async function assertUnionMoveSafe(treeId: string, keepId: string, dropId: string): Promise<void> {
    const partners = await db
        .select({
            familyId: schema.familyPartners.familyId,
            personId: schema.familyPartners.personId,
        })
        .from(schema.familyPartners)
        .where(eq(schema.familyPartners.treeId, treeId));
    const children = await db
        .select({
            familyId: schema.familyChildren.familyId,
            personId: schema.familyChildren.personId,
        })
        .from(schema.familyChildren)
        .where(eq(schema.familyChildren.treeId, treeId));

    const relabel = (personId: string) => (personId === dropId ? keepId : personId);

    const partnerOf = new Map<string, Set<string>>();
    for (const row of partners) {
        const set = partnerOf.get(relabel(row.personId)) ?? new Set<string>();
        set.add(row.familyId);
        partnerOf.set(relabel(row.personId), set);
    }
    const childOf = new Map<string, Set<string>>();
    for (const row of children) {
        const set = childOf.get(relabel(row.personId)) ?? new Set<string>();
        set.add(row.familyId);
        childOf.set(relabel(row.personId), set);
    }

    for (const familyId of partnerOf.get(keepId) ?? []) {
        if (childOf.get(keepId)?.has(familyId)) {
            throw new Error(
                `familee.family_partners: person ${keepId} is already a child of family ${familyId}`,
            );
        }
    }

    // Ancestors of the survivor in the relabelled graph: parents are the partners of the
    // union in which a person is a child. Finding the survivor among them closes a cycle.
    const childrenByFamily = new Map<string, string[]>();
    for (const row of children) {
        const list = childrenByFamily.get(row.familyId) ?? [];
        list.push(row.personId);
        childrenByFamily.set(row.familyId, list);
    }
    const parentsOf = new Map<string, Set<string>>();
    for (const row of partners) {
        for (const childId of childrenByFamily.get(row.familyId) ?? []) {
            const set = parentsOf.get(relabel(childId)) ?? new Set<string>();
            set.add(relabel(row.personId));
            parentsOf.set(relabel(childId), set);
        }
    }
    const seen = new Set<string>([keepId]);
    const queue = [keepId];
    while (queue.length > 0) {
        const current = queue.pop() as string;
        for (const parent of parentsOf.get(current) ?? []) {
            if (parent === keepId) {
                throw new Error(
                    `familee.family_partners: partner ${keepId} closes a pedigree cycle`,
                );
            }
            if (!seen.has(parent)) {
                seen.add(parent);
                queue.push(parent);
            }
        }
    }
}

export async function mergePersonsCore(input: {
    treeId: string;
    keepId: string;
    dropId: string;
}): Promise<MergeSummary> {
    const { treeId, keepId, dropId } = input;
    if (keepId === dropId) throw new Error("familee.merge_persons: merge_self");

    const both = await db
        .select({ id: schema.persons.id, deletedAt: schema.persons.deletedAt })
        .from(schema.persons)
        .where(
            and(eq(schema.persons.treeId, treeId), inArray(schema.persons.id, [keepId, dropId])),
        );
    const keep = both.find((row) => row.id === keepId);
    const drop = both.find((row) => row.id === dropId);
    if (!keep || keep.deletedAt !== null) throw new Error("familee.merge_persons: merge_not_found");
    if (!drop || drop.deletedAt !== null) throw new Error("familee.merge_persons: merge_not_found");

    const now = new Date();

    // 1. Names.
    const keepNames = await db
        .select()
        .from(schema.personNames)
        .where(eq(schema.personNames.personId, keepId))
        .orderBy(schema.personNames.createdAt, schema.personNames.id);
    const dropNames = await db
        .select()
        .from(schema.personNames)
        .where(eq(schema.personNames.personId, dropId))
        .orderBy(schema.personNames.createdAt, schema.personNames.id);

    // 1a. The survivor's copy takes the notes of the duplicate when it has none of its own.
    for (const dropped of dropNames) {
        for (const kept of keepNames) {
            if (sameName(kept, dropped) && blank(kept.notes) && !blank(dropped.notes)) {
                await db
                    .update(schema.personNames)
                    .set({ notes: dropped.notes, updatedAt: now })
                    .where(eq(schema.personNames.id, kept.id));
            }
        }
    }

    // 1b. When the primary name of the record that goes is a duplicate and the survivor has no
    //     primary name at all, the survivor's copy becomes the primary one.
    const droppedPrimary = dropNames.find((name) => name.isPrimary);
    if (droppedPrimary && !keepNames.some((name) => name.isPrimary)) {
        const copy = keepNames.find((name) => sameName(name, droppedPrimary));
        if (copy) {
            await db
                .update(schema.personNames)
                .set({ isPrimary: true, updatedAt: now })
                .where(eq(schema.personNames.id, copy.id));
            copy.isPrimary = true;
        }
    }

    // 1c. The duplicates go, unless they carry notes that the survivor's copy does not.
    const survivingDropNames: PersonNameRow[] = [];
    for (const dropped of dropNames) {
        const duplicates = keepNames.filter((name) => sameName(name, dropped));
        const deletable =
            duplicates.length > 0 &&
            duplicates.some((kept) => blank(dropped.notes) || kept.notes === dropped.notes);
        if (deletable) {
            await db.delete(schema.personNames).where(eq(schema.personNames.id, dropped.id));
        } else {
            survivingDropNames.push(dropped);
        }
    }

    // 1d. The primary name of the survivor stays primary; the other names follow it. The demotion
    //     comes first (the single-primary rule would otherwise fight the move).
    const keepHasPrimary = keepNames.some((name) => name.isPrimary);
    if (keepHasPrimary) {
        for (const dropped of survivingDropNames) {
            if (dropped.isPrimary) {
                await db
                    .update(schema.personNames)
                    .set({ isPrimary: false, updatedAt: now })
                    .where(eq(schema.personNames.id, dropped.id));
            }
        }
    }
    let vNames = 0;
    for (const dropped of survivingDropNames) {
        await db
            .update(schema.personNames)
            .set({ personId: keepId, updatedAt: now })
            .where(eq(schema.personNames.id, dropped.id));
        vNames += 1;
    }

    // 2. Events. A type has one primary event: the survivor's wins, the other one stays a record.
    const keepPrimaryTypes = new Set(
        (
            await db
                .select({ typeCode: schema.events.typeCode })
                .from(schema.events)
                .where(and(eq(schema.events.personId, keepId), eq(schema.events.isPrimary, true)))
        ).map((row) => row.typeCode),
    );
    const dropEvents = await db
        .select({
            id: schema.events.id,
            typeCode: schema.events.typeCode,
            isPrimary: schema.events.isPrimary,
        })
        .from(schema.events)
        .where(eq(schema.events.personId, dropId));
    for (const event of dropEvents) {
        await db
            .update(schema.events)
            .set({
                personId: keepId,
                isPrimary:
                    event.isPrimary && keepPrimaryTypes.has(event.typeCode)
                        ? false
                        : event.isPrimary,
                updatedAt: now,
            })
            .where(eq(schema.events.id, event.id));
    }
    const vEvents = dropEvents.length;

    // 3. Citations and notes follow the person.
    const citations = await db
        .update(schema.citations)
        .set({ personId: keepId })
        .where(eq(schema.citations.personId, dropId));
    const vCitations = rowCount(citations);
    const notes = await db
        .update(schema.notes)
        .set({ personId: keepId })
        .where(eq(schema.notes.personId, dropId));
    const vNotes = rowCount(notes);

    // 3a. The tags of the people in the photographs follow the survivor; a file tagged with
    //     both records keeps one tag, not two.
    const keepTaggedMedia = new Set(
        (
            await db
                .select({ mediaId: schema.mediaPeople.mediaId })
                .from(schema.mediaPeople)
                .where(eq(schema.mediaPeople.personId, keepId))
        ).map((row) => row.mediaId),
    );
    const dropTags = await db
        .select()
        .from(schema.mediaPeople)
        .where(eq(schema.mediaPeople.personId, dropId));
    let vTags = 0;
    for (const tag of dropTags) {
        if (keepTaggedMedia.has(tag.mediaId)) {
            await db.delete(schema.mediaPeople).where(eq(schema.mediaPeople.id, tag.id));
        } else {
            await db
                .update(schema.mediaPeople)
                .set({ personId: keepId })
                .where(eq(schema.mediaPeople.id, tag.id));
            vTags += 1;
        }
    }

    // 3b. The fields of the record itself: the survivor keeps what it has, an empty value is
    //     filled from the record that goes; privacy takes the stricter of the two.
    const [keepRow] = await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.id, keepId))
        .limit(1);
    const [dropRow] = await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.id, dropId))
        .limit(1);
    if (keepRow && dropRow) {
        await db
            .update(schema.persons)
            .set({
                sex:
                    keepRow.sex === "unknown" && dropRow.sex !== "unknown"
                        ? dropRow.sex
                        : keepRow.sex,
                isLiving: keepRow.isLiving ?? dropRow.isLiving,
                privacy:
                    keepRow.privacy === "private" || dropRow.privacy === "private"
                        ? "private"
                        : keepRow.privacy === "members" || dropRow.privacy === "members"
                          ? "members"
                          : keepRow.privacy,
                headline: keepRow.headline ?? dropRow.headline,
                notes: keepRow.notes ?? dropRow.notes,
                updatedAt: now,
            })
            .where(eq(schema.persons.id, keepId));
    }

    // 4. Photographs. A file already linked to the survivor is not linked twice, and one
    //    portrait is the main one.
    const keepMedia = new Set(
        (
            await db
                .select({ mediaId: schema.mediaLinks.mediaId })
                .from(schema.mediaLinks)
                .where(eq(schema.mediaLinks.personId, keepId))
        ).map((row) => row.mediaId),
    );
    const keepHasPrimaryPhoto =
        (
            await db
                .select({ id: schema.mediaLinks.id })
                .from(schema.mediaLinks)
                .where(
                    and(
                        eq(schema.mediaLinks.personId, keepId),
                        eq(schema.mediaLinks.isPrimary, true),
                    ),
                )
                .limit(1)
        ).length > 0;
    const dropLinks = await db
        .select()
        .from(schema.mediaLinks)
        .where(eq(schema.mediaLinks.personId, dropId));
    let vPhotos = 0;
    for (const link of dropLinks) {
        if (keepMedia.has(link.mediaId)) {
            await db.delete(schema.mediaLinks).where(eq(schema.mediaLinks.id, link.id));
        } else {
            await db
                .update(schema.mediaLinks)
                .set({
                    personId: keepId,
                    isPrimary: link.isPrimary && keepHasPrimaryPhoto ? false : link.isPrimary,
                })
                .where(eq(schema.mediaLinks.id, link.id));
            vPhotos += 1;
        }
    }

    // 5. Unions. The pedigree guard runs first: the whole merge stops instead of closing a cycle.
    await assertUnionMoveSafe(treeId, keepId, dropId);

    const keepFamilies = new Set(
        (
            await db
                .select({ familyId: schema.familyPartners.familyId })
                .from(schema.familyPartners)
                .where(eq(schema.familyPartners.personId, keepId))
        ).map((row) => row.familyId),
    );
    const dropPartnerRows = await db
        .select()
        .from(schema.familyPartners)
        .where(eq(schema.familyPartners.personId, dropId));
    let vUnions = 0;
    for (const row of dropPartnerRows) {
        const whereRow = and(
            eq(schema.familyPartners.treeId, row.treeId),
            eq(schema.familyPartners.familyId, row.familyId),
            eq(schema.familyPartners.personId, row.personId),
        );
        if (keepFamilies.has(row.familyId)) {
            await db.delete(schema.familyPartners).where(whereRow);
        } else {
            await db.update(schema.familyPartners).set({ personId: keepId }).where(whereRow);
            vUnions += 1;
        }
    }

    const keepChildFamilies = new Set(
        (
            await db
                .select({ familyId: schema.familyChildren.familyId })
                .from(schema.familyChildren)
                .where(eq(schema.familyChildren.personId, keepId))
        ).map((row) => row.familyId),
    );
    const dropChildRows = await db
        .select()
        .from(schema.familyChildren)
        .where(eq(schema.familyChildren.personId, dropId));
    for (const row of dropChildRows) {
        const whereRow = and(
            eq(schema.familyChildren.treeId, row.treeId),
            eq(schema.familyChildren.familyId, row.familyId),
            eq(schema.familyChildren.personId, row.personId),
        );
        if (keepChildFamilies.has(row.familyId)) {
            await db.delete(schema.familyChildren).where(whereRow);
        } else {
            await db.update(schema.familyChildren).set({ personId: keepId }).where(whereRow);
        }
    }

    // The relation a child has towards one parent is keyed by that parent's identifier: the key
    // moves to the survivor. When the survivor already has a key of its own there, it wins.
    const childRows = await db
        .select()
        .from(schema.familyChildren)
        .where(eq(schema.familyChildren.treeId, treeId));
    for (const row of childRows) {
        const map = row.relationByPartner ?? {};
        if (!(dropId in map)) continue;
        const next: Record<string, string> = { ...map };
        delete next[dropId];
        if (!(keepId in map)) next[keepId] = map[dropId] as string;
        await db
            .update(schema.familyChildren)
            .set({ relationByPartner: next as typeof row.relationByPartner })
            .where(
                and(
                    eq(schema.familyChildren.treeId, treeId),
                    eq(schema.familyChildren.familyId, row.familyId),
                    eq(schema.familyChildren.personId, row.personId),
                ),
            );
    }

    // 6. A member who had chosen the person who goes now has the survivor — or nobody, when
    //    somebody else in the same tree had already chosen the survivor.
    let vMembers = 0;
    const choosers = await db
        .select()
        .from(schema.treeMembers)
        .where(eq(schema.treeMembers.selfPersonId, dropId));
    const keepChosen =
        (
            await db
                .select({ userId: schema.treeMembers.userId })
                .from(schema.treeMembers)
                .where(
                    and(
                        eq(schema.treeMembers.treeId, treeId),
                        eq(schema.treeMembers.selfPersonId, keepId),
                    ),
                )
                .limit(1)
        ).length > 0;
    for (const member of choosers) {
        await db
            .update(schema.treeMembers)
            .set(keepChosen ? { selfPersonId: null, selfChosenAt: null } : { selfPersonId: keepId })
            .where(
                and(
                    eq(schema.treeMembers.treeId, member.treeId),
                    eq(schema.treeMembers.userId, member.userId),
                ),
            );
        vMembers += 1;
    }

    // 7. The identifiers of the files follow the survivor, so a repeated import finds him.
    await db
        .update(schema.personXrefs)
        .set({ personId: keepId })
        .where(and(eq(schema.personXrefs.treeId, treeId), eq(schema.personXrefs.personId, dropId)));
    if (dropRow?.gedcomXref) {
        const existing = await db
            .select({ id: schema.personXrefs.id })
            .from(schema.personXrefs)
            .where(
                and(
                    eq(schema.personXrefs.treeId, treeId),
                    eq(schema.personXrefs.xref, dropRow.gedcomXref),
                ),
            )
            .limit(1);
        if (existing.length === 0) {
            await db.insert(schema.personXrefs).values({
                treeId,
                personId: keepId,
                xref: dropRow.gedcomXref,
            });
        }
    }

    // 8. The empty record goes; everything else has been moved. Its remaining citations and
    //    notes (there are none: they moved above) would cascade with it.
    await db
        .delete(schema.persons)
        .where(and(eq(schema.persons.treeId, treeId), eq(schema.persons.id, dropId)));

    return {
        names: vNames,
        events: vEvents,
        citations: vCitations,
        notes: vNotes,
        tags: vTags,
        photos: vPhotos,
        unions: vUnions,
        members: vMembers,
    };
}

export async function mergePlacesCore(input: {
    treeId: string;
    keepId: string;
    dropId: string;
}): Promise<MergeSummary> {
    const { treeId, keepId, dropId } = input;
    if (keepId === dropId) throw new Error("familee.merge_places: merge_self");

    const both = await db
        .select({ id: schema.places.id, parentId: schema.places.parentId })
        .from(schema.places)
        .where(and(eq(schema.places.treeId, treeId), inArray(schema.places.id, [keepId, dropId])));
    const keep = both.find((row) => row.id === keepId);
    const drop = both.find((row) => row.id === dropId);
    if (!keep || !drop) throw new Error("familee.merge_places: merge_not_found");

    const now = new Date();

    // 1. The survivor cannot end up inside itself: when it sits anywhere under the place that
    //    goes, it is first lifted to the parent of that place.
    let cursor: string | null = keep.parentId;
    let depth = 0;
    let under = false;
    while (cursor !== null && depth < 64) {
        if (cursor === dropId) {
            under = true;
            break;
        }
        const [parent] = await db
            .select({ parentId: schema.places.parentId })
            .from(schema.places)
            .where(eq(schema.places.id, cursor))
            .limit(1);
        cursor = parent?.parentId ?? null;
        depth += 1;
    }
    if (under) {
        await db
            .update(schema.places)
            .set({ parentId: drop.parentId, updatedAt: now })
            .where(eq(schema.places.id, keepId));
    }

    // 2. The children of the place that goes become children of the survivor (itself excluded).
    const children = await db
        .update(schema.places)
        .set({ parentId: keepId, updatedAt: now })
        .where(and(eq(schema.places.parentId, dropId), ne(schema.places.id, keepId)));
    const vChildren = rowCount(children);

    // 3. Everything that points at the place follows it.
    const events = await db
        .update(schema.events)
        .set({ placeId: keepId, updatedAt: now })
        .where(eq(schema.events.placeId, dropId));
    const vEvents = rowCount(events);
    const media = await db
        .update(schema.media)
        .set({ placeId: keepId })
        .where(eq(schema.media.placeId, dropId));
    const vMedia = rowCount(media);
    const notes = await db
        .update(schema.notes)
        .set({ placeId: keepId, updatedAt: now })
        .where(eq(schema.notes.placeId, dropId));
    const vNotes = rowCount(notes);

    // 4. A link that the survivor already has is not made twice; the rest follow.
    const keepLinkedMedia = new Set(
        (
            await db
                .select({ mediaId: schema.mediaLinks.mediaId })
                .from(schema.mediaLinks)
                .where(eq(schema.mediaLinks.placeId, keepId))
        ).map((row) => row.mediaId),
    );
    const dropLinks = await db
        .select()
        .from(schema.mediaLinks)
        .where(eq(schema.mediaLinks.placeId, dropId));
    let vLinks = 0;
    for (const link of dropLinks) {
        if (keepLinkedMedia.has(link.mediaId)) {
            await db.delete(schema.mediaLinks).where(eq(schema.mediaLinks.id, link.id));
        } else {
            await db
                .update(schema.mediaLinks)
                .set({ placeId: keepId })
                .where(eq(schema.mediaLinks.id, link.id));
            vLinks += 1;
        }
    }

    // 5. What the survivor does not know, it learns from the record that goes.
    const [keepRow] = await db
        .select()
        .from(schema.places)
        .where(eq(schema.places.id, keepId))
        .limit(1);
    const [dropRow] = await db
        .select()
        .from(schema.places)
        .where(eq(schema.places.id, dropId))
        .limit(1);
    if (keepRow && dropRow) {
        await db
            .update(schema.places)
            .set({
                kind: keepRow.kind === "other" ? dropRow.kind : keepRow.kind,
                latitude: keepRow.latitude ?? dropRow.latitude,
                longitude: keepRow.longitude ?? dropRow.longitude,
                formerNames:
                    (keepRow.formerNames?.length ?? 0) === 0
                        ? dropRow.formerNames
                        : keepRow.formerNames,
                notes: blank(keepRow.notes) ? dropRow.notes : keepRow.notes,
                updatedAt: now,
            })
            .where(eq(schema.places.id, keepId));
    }

    await db
        .delete(schema.places)
        .where(and(eq(schema.places.treeId, treeId), eq(schema.places.id, dropId)));

    // The re-parented children (and the survivor itself, when lifted) carry new paths.
    await refreshPlaceSubtree(keepId);

    return { events: vEvents, media: vMedia, notes: vNotes, links: vLinks, children: vChildren };
}

export async function mergeSourcesCore(input: {
    treeId: string;
    keepId: string;
    dropId: string;
}): Promise<MergeSummary> {
    const { treeId, keepId, dropId } = input;
    if (keepId === dropId) throw new Error("familee.merge_sources: merge_self");

    const both = await db
        .select()
        .from(schema.sources)
        .where(
            and(eq(schema.sources.treeId, treeId), inArray(schema.sources.id, [keepId, dropId])),
        );
    const keep = both.find((row) => row.id === keepId);
    const drop = both.find((row) => row.id === dropId);
    if (!keep || !drop) throw new Error("familee.merge_sources: merge_not_found");

    const now = new Date();

    // 1. The citations follow the document that stays.
    const citations = await db
        .update(schema.citations)
        .set({ sourceId: keepId, updatedAt: now })
        .where(eq(schema.citations.sourceId, dropId));
    const vCitations = rowCount(citations);
    const notes = await db
        .update(schema.notes)
        .set({ sourceId: keepId, updatedAt: now })
        .where(eq(schema.notes.sourceId, dropId));
    const vNotes = rowCount(notes);

    // 2. A link that the survivor already has is not made twice; the rest follow.
    const keepLinkedMedia = new Set(
        (
            await db
                .select({ mediaId: schema.mediaLinks.mediaId })
                .from(schema.mediaLinks)
                .where(eq(schema.mediaLinks.sourceId, keepId))
        ).map((row) => row.mediaId),
    );
    const dropLinks = await db
        .select()
        .from(schema.mediaLinks)
        .where(eq(schema.mediaLinks.sourceId, dropId));
    let vLinks = 0;
    for (const link of dropLinks) {
        if (keepLinkedMedia.has(link.mediaId)) {
            await db.delete(schema.mediaLinks).where(eq(schema.mediaLinks.id, link.id));
        } else {
            await db
                .update(schema.mediaLinks)
                .set({ sourceId: keepId })
                .where(eq(schema.mediaLinks.id, link.id));
            vLinks += 1;
        }
    }

    // 3. The empty record goes before the survivor takes its identifier (the unique index on
    //    gedcom_xref is not deferrable); everything that pointed at it has moved above.
    await db
        .delete(schema.sources)
        .where(and(eq(schema.sources.treeId, treeId), eq(schema.sources.id, dropId)));

    // 4. What the survivor does not know, it learns from the record that went.
    await db
        .update(schema.sources)
        .set({
            author: keep.author ?? drop.author,
            publication: keep.publication ?? drop.publication,
            callNumber: keep.callNumber ?? drop.callNumber,
            textExcerpt: keep.textExcerpt ?? drop.textExcerpt,
            url: keep.url ?? drop.url,
            repositoryId: keep.repositoryId ?? drop.repositoryId,
            gedcomXref: keep.gedcomXref ?? drop.gedcomXref,
            updatedAt: now,
        })
        .where(eq(schema.sources.id, keepId));

    return { citations: vCitations, notes: vNotes, links: vLinks };
}

/** The rows an update touched, across dialects (pg rowCount, sqlite changes, mysql affectedRows). */
function rowCount(result: unknown): number {
    if (Array.isArray(result)) return result.length;
    const header = result as { rowCount?: number; changes?: number; affectedRows?: number };
    if (typeof header?.rowCount === "number") return header.rowCount;
    if (typeof header?.changes === "number") return header.changes;
    if (typeof header?.affectedRows === "number") return header.affectedRows;
    return 0;
}

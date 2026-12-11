/**
 * Familee - merging two records of the same person, place or source
 *
 * The work itself is in lib/merge-core.ts (the port of the old database functions
 * merge_persons / merge_places / merge_sources, so every dialect runs the same code):
 * it moves the names, events, citations, notes, photographs and unions onto the survivor
 * and removes the record that is left empty. What is here is the role check and the note
 * in the audit log. Editors and above, like every other change of the tree. Called from
 * the route handler POST src/app/api/trees/[slug]/merge.
 */

import { writeAudit } from "@/lib/audit";
import { mergeErrorKey } from "@/lib/db-errors";
import {
    type MergeSummary,
    mergePersonsCore,
    mergePlacesCore,
    mergeSourcesCore,
} from "@/lib/merge-core";
import { atLeast, type MemberRole } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export type MergeResult =
    | { ok: true; names: number; events: number; photos: number; unions: number }
    | { ok: false; error: string; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RecordMergeResult =
    | { ok: true; moved: number }
    | { ok: false; error: string; message?: string };

/** Writes the line in the history of a finished merge. */
async function auditMerge(entry: {
    treeId: string;
    userId: string;
    entityType: string;
    keepId: string;
    dropId: string;
}): Promise<void> {
    await writeAudit({
        treeId: entry.treeId,
        userId: entry.userId,
        action: "merge",
        entityType: entry.entityType,
        entityId: entry.keepId,
        changes: { merged: { from: entry.dropId, to: entry.keepId } },
    });
}

export async function mergePersons(input: {
    slug: string;
    /** The record that stays. */
    keepId: string;
    /** The record that goes, with everything of it moving to the keeper. */
    dropId: string;
}): Promise<MergeResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };

    const access = await getTreeAccess(input.slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "editor")) {
        return { ok: false, error: "auth.noPermission" };
    }
    if (!UUID.test(input.keepId) || !UUID.test(input.dropId)) {
        return { ok: false, error: "duplicates.notFound" };
    }
    if (input.keepId === input.dropId) return { ok: false, error: "duplicates.samePerson" };

    let summary: MergeSummary;
    try {
        summary = await mergePersonsCore({
            treeId: access.treeId,
            keepId: input.keepId,
            dropId: input.dropId,
        });
    } catch (error) {
        return { ok: false, error: mergeErrorKey(error, "person") };
    }

    await auditMerge({
        treeId: access.treeId,
        userId: user.id,
        entityType: "person",
        keepId: input.keepId,
        dropId: input.dropId,
    });

    return {
        ok: true,
        names: summary.names ?? 0,
        events: summary.events ?? 0,
        photos: summary.photos ?? 0,
        unions: summary.unions ?? 0,
    };
}

/**
 * Merging two places, or two sources.
 *
 * The same shape as a person: one call per record that goes, the work done by
 * lib/merge-core.ts. A place carries its events, its media and its notes with it and its
 * children become children of the survivor; a source carries its citations. Both are
 * checked against the tree and both leave a line in the history.
 */
export async function mergeRecord(
    kind: "place" | "source",
    input: { slug: string; keepId: string; dropId: string },
): Promise<RecordMergeResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.noPermission" };

    const access = await getTreeAccess(input.slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "editor")) {
        return { ok: false, error: "auth.noPermission" };
    }
    if (!UUID.test(input.keepId) || !UUID.test(input.dropId)) {
        return { ok: false, error: `${kind}.notFound` };
    }
    if (input.keepId === input.dropId) return { ok: false, error: "duplicates.sameRecord" };

    let summary: MergeSummary;
    try {
        summary =
            kind === "place"
                ? await mergePlacesCore({
                      treeId: access.treeId,
                      keepId: input.keepId,
                      dropId: input.dropId,
                  })
                : await mergeSourcesCore({
                      treeId: access.treeId,
                      keepId: input.keepId,
                      dropId: input.dropId,
                  });
    } catch (error) {
        return { ok: false, error: mergeErrorKey(error, kind) };
    }

    await auditMerge({
        treeId: access.treeId,
        userId: user.id,
        entityType: kind === "place" ? "place" : "source",
        keepId: input.keepId,
        dropId: input.dropId,
    });

    const moved = Object.values(summary).reduce((sum, count) => sum + (count ?? 0), 0);
    return { ok: true, moved };
}

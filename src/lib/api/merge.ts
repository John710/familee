/**
 * Familee - the browser side of merging two records
 *
 * Runs in the browser and calls the route handler POST /api/trees/<slug>/merge.
 */

import { apiSend } from "@/lib/api/client";
import type { MergeResult, RecordMergeResult } from "@/lib/services/merge";

export type { MergeResult, RecordMergeResult };

export function mergePersonsAction(input: {
    slug: string;
    keepId: string;
    dropId: string;
}): Promise<MergeResult> {
    return apiSend<MergeResult>(`/api/trees/${input.slug}/merge`, "POST", {
        kind: "person",
        keepId: input.keepId,
        dropId: input.dropId,
    });
}

export function mergePlacesAction(input: {
    slug: string;
    keepId: string;
    dropId: string;
}): Promise<RecordMergeResult> {
    return apiSend<RecordMergeResult>(`/api/trees/${input.slug}/merge`, "POST", {
        kind: "place",
        keepId: input.keepId,
        dropId: input.dropId,
    });
}

export function mergeSourcesAction(input: {
    slug: string;
    keepId: string;
    dropId: string;
}): Promise<RecordMergeResult> {
    return apiSend<RecordMergeResult>(`/api/trees/${input.slug}/merge`, "POST", {
        kind: "source",
        keepId: input.keepId,
        dropId: input.dropId,
    });
}

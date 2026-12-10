/**
 * Familee - the browser side of the GEDCOM import
 *
 * Runs in the browser and calls the route handler POST /api/trees/<slug>/gedcom, naming the step
 * (`preview` or `commit`).
 */

import { apiSend } from "@/lib/api/client";
import type { CommitResult, PreviewResult } from "@/lib/services/gedcom";

export type { CommitResult, PreviewResult };

export function previewGedcomAction(input: {
    slug: string;
    bytes: string;
}): Promise<PreviewResult> {
    return apiSend<PreviewResult>(`/api/trees/${input.slug}/gedcom`, "POST", {
        step: "preview",
        bytes: input.bytes,
    });
}

export function commitGedcomAction(input: { slug: string; bytes: string }): Promise<CommitResult> {
    return apiSend<CommitResult>(`/api/trees/${input.slug}/gedcom`, "POST", {
        step: "commit",
        bytes: input.bytes,
    });
}

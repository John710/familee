/**
 * Familee - the browser side of the GEDCOM import
 *
 * Runs in the browser and calls the route handlers
 * POST /api/trees/<slug>/gedcom/preview and POST /api/trees/<slug>/gedcom/commit.
 */

import { apiSend } from "@/lib/api/client";
import type { CommitResult, PreviewResult } from "@/lib/services/gedcom";

export type { CommitResult, PreviewResult };

export function previewGedcomAction(input: {
    slug: string;
    bytes: string;
}): Promise<PreviewResult> {
    return apiSend<PreviewResult>(`/api/trees/${input.slug}/gedcom/preview`, "POST", {
        bytes: input.bytes,
    });
}

export function commitGedcomAction(input: { slug: string; bytes: string }): Promise<CommitResult> {
    return apiSend<CommitResult>(`/api/trees/${input.slug}/gedcom/commit`, "POST", {
        bytes: input.bytes,
    });
}

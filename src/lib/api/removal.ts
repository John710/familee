/**
 * Familee - the browser side of the trash and the tree deletion
 *
 * Runs in the browser and calls the route handlers under src/app/api/trees/[slug].
 */

import { apiSend } from "@/lib/api/client";
import type { RemovalResult } from "@/lib/services/removal";

export type { RemovalResult };

export function deleteTreeAction(input: {
    slug: string;
    confirmSlug: string;
}): Promise<RemovalResult> {
    return apiSend<RemovalResult>(`/api/trees/${input.slug}`, "DELETE", {
        confirmSlug: input.confirmSlug,
    });
}

export function deletePersonAction(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    return apiSend<RemovalResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/trash`,
        "POST",
    );
}

export function restorePersonAction(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    return apiSend<RemovalResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/trash`,
        "DELETE",
    );
}

export function purgePersonAction(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    return apiSend<RemovalResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/purge`,
        "DELETE",
    );
}

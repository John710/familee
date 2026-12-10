/**
 * Familee - the browser side of unions and children
 *
 * Runs in the browser and calls the route handlers under src/app/api/trees/[slug]/unions.
 */

import { apiSend } from "@/lib/api/client";
import type { UnionResult } from "@/lib/services/unions";

export type { UnionResult };

export function createUnionAction(input: {
    slug: string;
    personId: string;
    partnerId: string | null;
    type: string;
}): Promise<UnionResult<{ familyId: string }>> {
    return apiSend<UnionResult<{ familyId: string }>>(`/api/trees/${input.slug}/unions`, "POST", {
        personId: input.personId,
        partnerId: input.partnerId,
        type: input.type,
    });
}

export function addChildAction(input: {
    slug: string;
    familyId: string;
    childId: string;
    relation: string;
}): Promise<UnionResult> {
    return apiSend<UnionResult>(
        `/api/trees/${input.slug}/unions/${input.familyId}/children`,
        "POST",
        { childId: input.childId, relation: input.relation },
    );
}

/**
 * Familee - the browser side of a union's events
 *
 * Runs in the browser and calls the route handlers under
 * src/app/api/trees/[slug]/families/[familyId]/events.
 */

import { apiSend } from "@/lib/api/client";
import type { FamilyEventInput, FamilyEventResult } from "@/lib/services/family-events";

export type { FamilyEventInput, FamilyEventResult };

export function saveFamilyEventAction(
    input: FamilyEventInput,
): Promise<FamilyEventResult<{ eventId: string }>> {
    return apiSend<FamilyEventResult<{ eventId: string }>>(
        `/api/trees/${input.slug}/families/${input.familyId}/events`,
        "POST",
        {
            eventId: input.eventId,
            typeCode: input.typeCode,
            value: input.value,
            description: input.description,
            date: input.date,
            placeId: input.placeId,
        },
    );
}

export function deleteFamilyEventAction(input: {
    slug: string;
    familyId: string;
    eventId: string;
}): Promise<FamilyEventResult> {
    return apiSend<FamilyEventResult>(
        `/api/trees/${input.slug}/families/${input.familyId}/events/${input.eventId}`,
        "DELETE",
    );
}

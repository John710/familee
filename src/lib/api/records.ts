/**
 * Familee - the browser side of the additional names and the other events of a person
 *
 * Runs in the browser and calls the route handlers under
 * src/app/api/trees/[slug]/persons/[personId]/names and .../events.
 */

import { apiSend } from "@/lib/api/client";
import type { EventInput, NameInput, RecordResult } from "@/lib/services/records";

export type { EventInput, NameInput, RecordResult };

export function saveNameAction(input: NameInput): Promise<RecordResult<{ nameId: string }>> {
    return apiSend<RecordResult<{ nameId: string }>>(
        `/api/trees/${input.slug}/persons/${input.personId}/names`,
        "POST",
        {
            nameId: input.nameId,
            type: input.type,
            surname: input.surname,
            given: input.given,
            patronymic: input.patronymic,
            nickname: input.nickname,
        },
    );
}

export function deleteNameAction(input: {
    slug: string;
    personId: string;
    nameId: string;
}): Promise<RecordResult> {
    return apiSend<RecordResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/names/${input.nameId}`,
        "DELETE",
    );
}

export function saveEventAction(input: EventInput): Promise<RecordResult<{ eventId: string }>> {
    return apiSend<RecordResult<{ eventId: string }>>(
        `/api/trees/${input.slug}/persons/${input.personId}/events`,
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

export function deleteEventAction(input: {
    slug: string;
    personId: string;
    eventId: string;
}): Promise<RecordResult> {
    return apiSend<RecordResult>(
        `/api/trees/${input.slug}/persons/${input.personId}/events/${input.eventId}`,
        "DELETE",
    );
}

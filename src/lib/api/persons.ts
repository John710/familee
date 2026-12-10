/**
 * Familee - the browser side of persons
 *
 * Runs in the browser and calls the route handlers under src/app/api/trees/[slug]/persons.
 */

import { apiSend } from "@/lib/api/client";
import type { PersonInput, PersonResult } from "@/lib/services/persons";

export type { PersonInput, PersonResult };

export function createPersonAction(
    input: Omit<PersonInput, "personId">,
): Promise<PersonResult<{ personId: string }>> {
    return apiSend<PersonResult<{ personId: string }>>(
        `/api/trees/${input.slug}/persons`,
        "POST",
        input,
    );
}

export function updatePersonAction(input: PersonInput): Promise<PersonResult> {
    return apiSend<PersonResult>(
        `/api/trees/${input.slug}/persons/${input.personId}`,
        "PUT",
        input,
    );
}

/**
 * Familee - the browser side of the profile
 *
 * Runs in the browser and calls the route handler PUT /api/trees/<slug>/self.
 */

import { apiSend } from "@/lib/api/client";

export type ProfileResult = { ok: true } | { ok: false; error: string; message?: string };

export function setSelfPersonAction(input: {
    slug: string;
    personId: string | null;
}): Promise<ProfileResult> {
    return apiSend<ProfileResult>(`/api/trees/${input.slug}/self`, "PUT", {
        personId: input.personId,
    });
}

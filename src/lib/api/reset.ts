/**
 * Familee - the browser side of the password reset link
 *
 * Runs in the browser and calls the route handler POST /api/trees/<slug>/members/reset-link.
 */

import { apiSend } from "@/lib/api/client";

export type ResetResult =
    | { ok: true; url: string }
    | { ok: false; error: string; message?: string };

export function issueResetLinkAction(input: { slug: string; email: string }): Promise<ResetResult> {
    return apiSend<ResetResult>(`/api/trees/${input.slug}/members/reset-link`, "POST", {
        email: input.email,
    });
}

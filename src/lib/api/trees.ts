/**
 * Familee - the browser side of trees and their invitations
 *
 * Runs in the browser and calls the route handlers under src/app/api/trees.
 */

import { apiSend } from "@/lib/api/client";
import type { TreeResult } from "@/lib/services/trees";

export type { TreeResult };

export function createTreeAction(input: {
    title: string;
    slug: string;
}): Promise<TreeResult<{ slug: string }>> {
    return apiSend<TreeResult<{ slug: string }>>("/api/trees", "POST", input);
}

export function createInvitationAction(input: {
    slug: string;
    email: string;
    role: string;
}): Promise<TreeResult<{ url: string; expiresAt: string }>> {
    return apiSend<TreeResult<{ url: string; expiresAt: string }>>(
        `/api/trees/${input.slug}/invitations`,
        "POST",
        { email: input.email, role: input.role },
    );
}

export function rotateCalendarTokenAction(input: { slug: string }): Promise<TreeResult> {
    return apiSend<TreeResult>(`/api/trees/${input.slug}/calendar-token`, "POST");
}

export function revokeInvitationAction(input: {
    slug: string;
    invitationId: string;
}): Promise<TreeResult> {
    return apiSend<TreeResult>(
        `/api/trees/${input.slug}/invitations/${input.invitationId}`,
        "DELETE",
    );
}

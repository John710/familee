/**
 * Familee - the browser side of member management
 *
 * Runs in the browser and calls the route handler under src/app/api/trees/[slug]/members/[userId].
 */

import { apiSend } from "@/lib/api/client";
import type { MemberResult } from "@/lib/services/members";

export type { MemberResult };

export function changeMemberRoleAction(input: {
    slug: string;
    userId: string;
    role: string;
}): Promise<MemberResult> {
    return apiSend<MemberResult>(`/api/trees/${input.slug}/members/${input.userId}`, "PATCH", {
        role: input.role,
    });
}

export function removeMemberAction(input: { slug: string; userId: string }): Promise<MemberResult> {
    return apiSend<MemberResult>(`/api/trees/${input.slug}/members/${input.userId}`, "DELETE");
}

/**
 * Familee - the browser side of the first run and invitations
 *
 * Runs in the browser and calls the route handlers POST /api/setup and POST /api/invite/<token>.
 */

import { apiSend } from "@/lib/api/client";
import type { AccessResult } from "@/lib/services/access";

export type { AccessResult };

export function setupAction(input: {
    name: string;
    username: string;
    email: string;
    password: string;
}): Promise<AccessResult> {
    return apiSend<AccessResult>("/api/setup", "POST", input);
}

export function acceptInvitationAction(input: {
    token: string;
    name?: string;
    username?: string;
    email?: string;
    password?: string;
}): Promise<AccessResult> {
    return apiSend<AccessResult>(`/api/invite/${input.token}`, "POST", {
        name: input.name,
        username: input.username,
        email: input.email,
        password: input.password,
    });
}

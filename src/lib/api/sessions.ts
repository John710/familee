/**
 * Familee - the browser side of ending sessions
 *
 * Runs in the browser and calls the route handlers under src/app/api/profile/sessions.
 */

import { apiSend } from "@/lib/api/client";

export type SessionResult = { ok: true } | { ok: false; error: string; message?: string };

export function revokeSessionAction(input: { sessionId: string }): Promise<SessionResult> {
    return apiSend<SessionResult>(`/api/profile/sessions/${input.sessionId}`, "DELETE");
}

export function revokeOtherSessionsAction(): Promise<SessionResult> {
    return apiSend<SessionResult>("/api/profile/sessions", "DELETE");
}

/**
 * Familee - route handlers for the profile
 *
 * Thin wrappers over src/lib/services; the checks live in the service. The browser calls them with
 * fetch (see src/lib/api).
 */

import { revokeOtherSessions } from "@/lib/services/sessions";

export async function DELETE() {
    return Response.json(await revokeOtherSessions());
}

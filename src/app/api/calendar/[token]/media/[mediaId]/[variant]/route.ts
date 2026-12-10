/**
 * Familee - showing a file of the archive to a caller with the tree's calendar token
 *
 * A calendar app on a phone, or a dashboard on the home network, has no session, so the address
 * carries the tree's own token (it lives in familee.trees.calendar_token) - the same key the
 * birthdays JSON uses. An unknown token gets the same 404 as a tree that does not exist: nothing
 * about the archive is said to somebody who does not have the key. The bytes are built by
 * lib/media-response.ts, the same code the session route uses.
 */

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { serveMedia } from "@/lib/media-response";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
    request: Request,
    { params }: { params: Promise<{ token: string; mediaId: string; variant: string }> },
) {
    const { token, mediaId, variant } = await params;
    if (!UUID.test(token)) return new Response("Not found", { status: 404 });

    const [tree] = await db
        .select({ id: schema.trees.id })
        .from(schema.trees)
        .where(eq(schema.trees.calendarToken, token))
        .limit(1);
    if (!tree) return new Response("Not found", { status: 404 });

    return serveMedia(request, tree.id, mediaId, variant);
}

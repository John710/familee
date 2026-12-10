/**
 * Familee - showing a file of the archive to a member of the tree
 *
 * The files are not public: the route gives a photograph, a document, a recording or a film to the
 * members of the tree it belongs to, and to nobody else. Anybody else gets the same 404 as for a
 * tree that does not exist. A caller without a session (a calendar app, a dashboard) uses the
 * calendar-token route instead (/api/calendar/[token]/media/...). The bytes themselves are built by
 * lib/media-response.ts, which both routes share.
 */

import { serveMedia } from "@/lib/media-response";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ slug: string; mediaId: string; variant: string }> },
) {
    const { slug, mediaId, variant } = await params;

    const user = await getCurrentUser();
    if (!user) return new Response("Sign in first", { status: 401 });

    const access = await getTreeAccess(slug, user.id);
    if (!access) return new Response("Not found", { status: 404 });

    return serveMedia(request, access.treeId, mediaId, variant);
}

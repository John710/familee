/**
 * Familee - a file of the archive as an HTTP response
 *
 * The bytes of a photograph, a document, a recording or a film, with the checks about the variant,
 * the type, the name and the byte range. Two routes share it: the session one
 * (/api/trees/[slug]/media/...) and the calendar-token one (/api/calendar/[token]/media/...). Each
 * decides for itself who may look; this module only answers with the file once that is settled.
 */

import { Readable } from "node:stream";

import { contentRange, parseByteRange } from "@/lib/http-range";
import { inlineable } from "@/lib/media-kind";
import { type MediaVariantName, mediaFileSize, openMediaFile } from "@/lib/media-storage";
import { findMediaFile } from "@/lib/photo-queries";

const VARIANTS: readonly MediaVariantName[] = ["thumb", "medium", "original"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function filenameHeader(name: string | null): string {
    if (!name) return "";
    // The name comes from the uploader; it is sent as an RFC 5987 value so nothing has to be escaped
    // by hand and a non-latin name arrives whole.
    return `; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** The file, or the same 404 as for a tree that does not exist. */
export async function serveMedia(
    request: Request,
    treeId: string,
    mediaId: string,
    variant: string,
): Promise<Response> {
    // Both parts come from the address: they are checked before they reach the database.
    if (!(VARIANTS as readonly string[]).includes(variant) || !UUID.test(mediaId)) {
        return new Response("Not found", { status: 404 });
    }

    const file = await findMediaFile(treeId, mediaId, variant as MediaVariantName);
    if (!file) return new Response("Not found", { status: 404 });

    const headers = new Headers({
        "Content-Type": file.mimeType,
        // The type above is ours; a browser must not decide for itself that a download is a page.
        "X-Content-Type-Options": "nosniff",
        "Accept-Ranges": "bytes",
        "Content-Disposition":
            (inlineable(file.mimeType) ? "inline" : "attachment") + filenameHeader(file.filename),
        "Cache-Control": "private, max-age=3600",
    });

    // The size of the file on the volume is the truth, not the number the row remembers: a range is
    // measured against what is actually there.
    const size = await mediaFileSize(file.key);
    if (size === null) return new Response("Not found", { status: 404 });

    const range = parseByteRange(request.headers.get("range"), size);
    if (range.kind === "unsatisfiable") {
        headers.set("Content-Range", `bytes */${size}`);
        return new Response(null, { status: 416, headers });
    }

    const stream = openMediaFile(
        file.key,
        range.kind === "range" ? { start: range.start, end: range.end } : undefined,
    );
    if (!stream) return new Response("Not found", { status: 404 });

    if (range.kind === "range") {
        headers.set("Content-Range", contentRange({ start: range.start, end: range.end }, size));
        headers.set("Content-Length", String(range.end - range.start + 1));
        return new Response(Readable.toWeb(stream) as ReadableStream, { status: 206, headers });
    }

    headers.set("Content-Length", String(size));
    return new Response(Readable.toWeb(stream) as ReadableStream, { status: 200, headers });
}

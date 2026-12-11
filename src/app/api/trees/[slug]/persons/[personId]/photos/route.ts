/**
 * Familee - adding a file to a person's album
 *
 * POST with a multipart form field "file": a photograph, a document, a recording, a film, or
 * anything else. Only an editor or higher in the tree may add files; anybody else gets the same 404
 * as for a tree that does not exist, or a 403 when they are a member without the right to write.
 * The answer is JSON with an error key from the translations, so the page can show the message in
 * the right language.
 */

import { codeForKey, localizedMessage } from "@/i18n/server-messages";
import { addPersonPhoto, type PhotoError } from "@/lib/photos";
import { atLeast } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";
import { declaredUpload, uploadLimit } from "@/lib/upload-limit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS: Record<PhotoError, number> = {
    "media.errors.unsupported": 415,
    "media.errors.failed": 422,
    "media.errors.duplicate": 409,
    "validation.invalidDate": 422,
    "members.notMember": 403,
    "person.notFound": 404,
    "event.notFound": 404,
};

async function reply(
    status: number,
    error: string,
    extra: Record<string, unknown> = {},
): Promise<Response> {
    const values = typeof extra.limit === "number" ? { limit: `${extra.limit} MB` } : undefined;
    return Response.json(
        {
            ok: false,
            error: codeForKey(error),
            message: await localizedMessage(error, values),
            ...extra,
        },
        { status },
    );
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    // The id comes from the address: it is checked before it reaches the database.
    if (!UUID.test(personId)) return await reply(404, "person.notFound");

    const user = await getCurrentUser();
    if (!user) return await reply(401, "auth.needSignIn");

    const access = await getTreeAccess(slug, user.id);
    if (!access) return await reply(404, "auth.noPermission");
    if (!atLeast(access.role, "editor")) return await reply(403, "auth.noPermission");

    const { limitMb, maxBytes } = uploadLimit();

    // The body is refused before it is read when the browser declares too much, and a request that
    // declares nothing is refused too: request.formData() buffers all of it, so an undeclared body
    // has no bound.
    const declared = declaredUpload(request.headers.get("content-length"), maxBytes);
    if (declared === "missing") return await reply(411, "media.errors.failed");
    if (declared === "tooLarge")
        return await reply(413, "media.errors.tooLarge", { limit: limitMb });

    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return await reply(400, "media.errors.failed");
    }

    const file = form.get("file");
    if (!(file instanceof File)) return await reply(400, "media.errors.failed");
    if (file.size > maxBytes) return await reply(413, "media.errors.tooLarge", { limit: limitMb });

    const result = await addPersonPhoto({
        treeId: access.treeId,
        personId,
        userId: user.id,
        source: Buffer.from(await file.arrayBuffer()),
        originalFilename: file.name || null,
        declaredType: file.type || null,
    });

    if (!result.ok) return await reply(STATUS[result.error], result.error);
    return Response.json({ ok: true, mediaId: result.mediaId });
}

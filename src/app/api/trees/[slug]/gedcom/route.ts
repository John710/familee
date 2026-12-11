/**
 * Familee - downloading a tree as a GEDCOM 7.0 file, and the GEDCOM import
 *
 * GET: only a member of the tree gets the file; anybody else gets the same 404 as for a tree that
 * does not exist. The file is UTF-8 with the header GEDC / VERS 7.0.
 *
 * POST: the import. The body says the step (`preview` writes nothing, `commit` writes the plan) and
 * carries the file as base64 (see src/lib/api). Both need the editor role or higher.
 */

import { apiResult } from "@/i18n/server-messages";
import { APP_VERSION } from "@/lib/app-version";
import { loadTreeForExport } from "@/lib/gedcom-data";
import { writeGedcom7 } from "@/lib/gedcom-export";
import { commitGedcom, previewGedcom } from "@/lib/services/gedcom";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    const user = await getCurrentUser();
    if (!user) {
        return new Response("Sign in first", { status: 401 });
    }

    const access = await getTreeAccess(slug, user.id);
    if (!access) {
        return new Response("Not found", { status: 404 });
    }

    const { persons, unions } = await loadTreeForExport(access.treeId);
    const text = writeGedcom7({
        persons,
        unions,
        sourceName: "Familee",
        // The version of this build, as the footer shows it, so a file says which release wrote it.
        sourceVersion: APP_VERSION,
    });

    return new Response(text, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": `attachment; filename="${slug}.ged"`,
        },
    });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { step?: string; bytes?: string };
    const bytes = body.bytes ?? "";

    if (body.step === "commit") return apiResult(await commitGedcom({ slug, bytes }));
    if (body.step === "preview") return apiResult(await previewGedcom({ slug, bytes }));
    return apiResult({ ok: false, error: "errors.generic" });
}

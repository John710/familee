/**
 * Familee - route handler that previews a GEDCOM import (writes nothing)
 *
 * The browser calls it with `POST /api/trees/<slug>/gedcom/preview` carrying the file as base64
 * (see src/lib/api). The editor role or higher is required; the checks live in the service.
 */

import { apiResult } from "@/i18n/server-messages";
import { previewGedcom } from "@/lib/services/gedcom";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { bytes?: string };
    return apiResult(await previewGedcom({ slug, bytes: body.bytes ?? "" }));
}

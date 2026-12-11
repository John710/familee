/**
 * Familee - route handler that commits a GEDCOM import (writes the previewed plan)
 *
 * The browser calls it with `POST /api/trees/<slug>/gedcom/commit` carrying the file as base64
 * (see src/lib/api). The editor role or higher is required; the checks live in the service.
 */

import { apiResult } from "@/i18n/server-messages";
import { commitGedcom } from "@/lib/services/gedcom";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as { bytes?: string };
    return apiResult(await commitGedcom({ slug, bytes: body.bytes ?? "" }));
}

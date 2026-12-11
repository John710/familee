/**
 * Familee - route handler that moves a person to the trash or takes him back
 *
 * The browser calls it with `POST /api/trees/<slug>/persons/<personId>/trash` to move him out and
 * `DELETE` on the same address to bring him back (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deletePerson, restorePerson } from "@/lib/services/removal";

export async function POST(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    return apiResult(await deletePerson({ slug, personId }));
}

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    return apiResult(await restorePerson({ slug, personId }));
}

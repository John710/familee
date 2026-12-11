/**
 * Familee - route handler that removes an additional name of a person
 *
 * The browser calls it with `DELETE /api/trees/<slug>/persons/<personId>/names/<nameId>
 * (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { deleteName } from "@/lib/services/records";

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ slug: string; personId: string; nameId: string }> },
) {
    const { slug, personId, nameId } = await params;
    return apiResult(await deleteName({ slug, personId, nameId }));
}

/**
 * Familee - route handler for the Ctrl+K search
 *
 * The browser calls it with `GET /api/palette?q=<query>&slug=<slug>`; `slug` is absent outside a
 * tree (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { searchPalette } from "@/lib/services/palette";

export async function GET(request: Request) {
    const url = new URL(request.url);
    const slug = url.searchParams.get("slug");
    const query = url.searchParams.get("q") ?? "";
    return apiResult(await searchPalette({ slug: slug || null, query }));
}

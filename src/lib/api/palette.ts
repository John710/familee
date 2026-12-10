/**
 * Familee - the browser side of the Ctrl+K search
 *
 * Runs in the browser and calls the route handler GET /api/palette.
 */

import { apiGet } from "@/lib/api/client";
import type { PaletteHit, PaletteResult } from "@/lib/services/palette";

export type { PaletteHit, PaletteResult };

export function searchPaletteAction(input: {
    slug: string | null;
    query: string;
}): Promise<PaletteResult> {
    const params = new URLSearchParams({ q: input.query });
    if (input.slug) params.set("slug", input.slug);
    return apiGet<PaletteResult>(`/api/palette?${params.toString()}`);
}

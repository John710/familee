/**
 * Familee - the browser side of the tree logo
 *
 * Runs in the browser and calls the route handler PUT /api/trees/<slug>/logo.
 */

import { apiSend } from "@/lib/api/client";

export type LogoResult =
    | { ok: true; logoData: string | null }
    | { ok: false; error: string; message?: string };

export function setTreeLogoAction(input: {
    slug: string;
    dataUrl: string | null;
}): Promise<LogoResult> {
    return apiSend<LogoResult>(`/api/trees/${input.slug}/logo`, "PUT", { dataUrl: input.dataUrl });
}

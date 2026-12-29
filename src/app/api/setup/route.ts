/**
 * Familee - route handler for the first-run setup
 *
 * The browser calls it with `POST /api/setup` (see src/lib/api).
 */

import { z } from "zod";
import { apiResult } from "@/i18n/server-messages";
import { setup } from "@/lib/services/access";

const setupBody = z.object({
    name: z.string().default(""),
    username: z.string().default(""),
    email: z.string().default(""),
    password: z.string().default(""),
});

export async function POST(request: Request) {
    const body = setupBody.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiResult({ ok: false, error: "validation.required" });
    return apiResult(await setup(body.data));
}

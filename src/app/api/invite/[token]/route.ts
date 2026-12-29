/**
 * Familee - route handler that accepts an invitation
 *
 * The browser calls it with `POST /api/invite/<token>` (see src/lib/api).
 */

import { z } from "zod";
import { apiResult } from "@/i18n/server-messages";
import { acceptInvitation } from "@/lib/services/access";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const body = z
        .object({
            name: z.string().optional(),
            email: z.string().optional(),
            username: z.string().optional(),
            password: z.string().optional(),
        })
        .safeParse(await request.json().catch(() => null));
    if (!body.success) return apiResult({ ok: false, error: "validation.required" });
    return apiResult(await acceptInvitation({ token, ...body.data }));
}

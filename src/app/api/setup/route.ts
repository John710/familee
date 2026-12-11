/**
 * Familee - route handler for the first-run setup
 *
 * The browser calls it with `POST /api/setup` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { setup } from "@/lib/services/access";

export async function POST(request: Request) {
    const body = (await request.json()) as { name?: string; email?: string; password?: string };
    return apiResult(
        await setup({
            name: body.name ?? "",
            email: body.email ?? "",
            password: body.password ?? "",
        }),
    );
}

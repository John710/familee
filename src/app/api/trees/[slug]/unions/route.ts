/**
 * Familee - route handler that creates a union
 *
 * The browser calls it with `POST /api/trees/<slug>/unions` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { createUnion } from "@/lib/services/unions";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as {
        personId?: string;
        partnerId?: string | null;
        type?: string;
    };
    return apiResult(
        await createUnion({
            slug,
            personId: body.personId ?? "",
            partnerId: body.partnerId ?? null,
            type: body.type ?? "",
        }),
    );
}

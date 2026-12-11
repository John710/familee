/**
 * Familee - route handler that adds or corrects an event of a union
 *
 * The browser calls it with `POST /api/trees/<slug>/families/<familyId>/events` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveFamilyEvent } from "@/lib/services/family-events";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; familyId: string }> },
) {
    const { slug, familyId } = await params;
    const body = (await request.json()) as {
        eventId?: string | null;
        typeCode?: string;
        value?: string;
        description?: string;
        date?: string;
        placeId?: string | null;
    };
    return apiResult(
        await saveFamilyEvent({
            slug,
            familyId,
            eventId: body.eventId ?? null,
            typeCode: body.typeCode ?? "",
            value: body.value ?? "",
            description: body.description ?? "",
            date: body.date ?? "",
            placeId: body.placeId ?? null,
        }),
    );
}

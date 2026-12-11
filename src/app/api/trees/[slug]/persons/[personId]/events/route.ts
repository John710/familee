/**
 * Familee - route handler that adds or corrects an other event of a person
 *
 * The browser calls it with `POST /api/trees/<slug>/persons/<personId>/events` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveEvent } from "@/lib/services/records";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    const body = (await request.json()) as {
        eventId?: string | null;
        typeCode?: string;
        value?: string;
        description?: string;
        date?: string;
        placeId?: string | null;
    };
    return apiResult(
        await saveEvent({
            slug,
            personId,
            eventId: body.eventId ?? null,
            typeCode: body.typeCode ?? "",
            value: body.value ?? "",
            description: body.description ?? "",
            date: body.date ?? "",
            placeId: body.placeId ?? null,
        }),
    );
}

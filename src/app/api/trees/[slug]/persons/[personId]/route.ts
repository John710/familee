/**
 * Familee - route handler that updates a person
 *
 * The browser calls it with `PUT /api/trees/<slug>/persons/<personId>` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { updatePerson } from "@/lib/services/persons";

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    return apiResult(
        await updatePerson({
            slug,
            personId,
            surname: String(body.surname ?? ""),
            given: String(body.given ?? ""),
            patronymic: String(body.patronymic ?? ""),
            suffix: body.suffix === undefined ? undefined : String(body.suffix),
            sex: (body.sex ?? "unknown") as "male" | "female" | "unknown",
            birth: String(body.birth ?? ""),
            death: String(body.death ?? ""),
            notes: String(body.notes ?? ""),
            birthPlaceId:
                body.birthPlaceId === undefined ? null : (body.birthPlaceId as string | null),
            deathPlaceId:
                body.deathPlaceId === undefined ? null : (body.deathPlaceId as string | null),
        }),
    );
}

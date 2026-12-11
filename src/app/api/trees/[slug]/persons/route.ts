/**
 * Familee - route handler that creates a person
 *
 * The browser calls it with `POST /api/trees/<slug>/persons` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { createPerson } from "@/lib/services/persons";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    return apiResult(
        await createPerson({
            slug,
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

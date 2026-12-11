/**
 * Familee - route handler that adds or corrects an additional name of a person
 *
 * The browser calls it with `POST /api/trees/<slug>/persons/<personId>/names` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { saveName } from "@/lib/services/records";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ slug: string; personId: string }> },
) {
    const { slug, personId } = await params;
    const body = (await request.json()) as {
        nameId?: string | null;
        type?: string;
        surname?: string;
        given?: string;
        patronymic?: string;
        nickname?: string;
    };
    return apiResult(
        await saveName({
            slug,
            personId,
            nameId: body.nameId ?? null,
            type: body.type ?? "",
            surname: body.surname ?? "",
            given: body.given ?? "",
            patronymic: body.patronymic ?? "",
            nickname: body.nickname ?? "",
        }),
    );
}

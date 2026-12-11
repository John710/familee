/**
 * Familee - route handler that adds or corrects a place of the library
 *
 * The browser calls it with `POST /api/trees/<slug>/places` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { savePlace } from "@/lib/services/library";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const body = (await request.json()) as {
        id?: string | null;
        name?: string;
        kind?: string;
        parentId?: string | null;
        notes?: string;
        latitude?: string;
        longitude?: string;
    };
    return apiResult(
        await savePlace({
            slug,
            id: body.id ?? null,
            name: body.name ?? "",
            kind: body.kind ?? "",
            parentId: body.parentId ?? null,
            notes: body.notes ?? "",
            latitude: body.latitude ?? "",
            longitude: body.longitude ?? "",
        }),
    );
}

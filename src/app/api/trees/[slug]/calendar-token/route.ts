/**
 * Familee - route handler that gives the calendar feed of a tree a new address
 *
 * The browser calls it with `POST /api/trees/<slug>/calendar-token` (see src/lib/api).
 */

import { rotateCalendarToken } from "@/lib/services/trees";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return Response.json(await rotateCalendarToken({ slug }));
}

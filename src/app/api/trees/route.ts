/**
 * Familee - route handler that creates a tree
 *
 * The browser calls it with `POST /api/trees` (see src/lib/api).
 */

import { createTree } from "@/lib/services/trees";

export async function POST(request: Request) {
    const body = (await request.json()) as { title?: string; slug?: string };
    return Response.json(await createTree({ title: body.title ?? "", slug: body.slug ?? "" }));
}

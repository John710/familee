/**
 * Familee - route handler that creates the demo tree
 *
 * The browser calls it with `POST /api/demo-tree` (see src/lib/api).
 */

import { apiResult } from "@/i18n/server-messages";
import { createDemoTree } from "@/lib/services/demo";

export async function POST() {
    return apiResult(await createDemoTree());
}

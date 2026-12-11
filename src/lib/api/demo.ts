/**
 * Familee - the browser side of creating the demo tree
 *
 * Runs in the browser and calls the route handler POST /api/demo-tree.
 */

import { apiSend } from "@/lib/api/client";

export type DemoResult = { ok: true } | { ok: false; error: string; message?: string };

export function createDemoTreeAction(): Promise<DemoResult> {
    return apiSend<DemoResult>("/api/demo-tree", "POST");
}

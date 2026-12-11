/**
 * Familee - route handler for the caller's per-type notification switches.
 *
 * GET resolves absent switches to on; PATCH merges single toggles into the stored
 * preferences, keeping only known source types (lib/notify-types.ts).
 */

import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiResult } from "@/i18n/server-messages";
import {
    isNotificationType,
    type NotificationPrefs,
    parseNotificationPrefs,
    resolveNotificationPrefs,
} from "@/lib/notify-types";
import { getCurrentUser } from "@/lib/session";

async function storedPrefs(userId: string): Promise<string | null> {
    const [row] = await db
        .select({ prefs: schema.users.notificationPrefs })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);
    return row?.prefs ?? null;
}

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return apiResult({ ok: false, error: "auth.needSignIn" });

    return apiResult({
        ok: true,
        prefs: resolveNotificationPrefs(parseNotificationPrefs(await storedPrefs(user.id))),
    });
}

export async function PATCH(request: Request) {
    const user = await getCurrentUser();
    if (!user) return apiResult({ ok: false, error: "auth.needSignIn" });

    const body = (await request.json().catch(() => ({}))) as {
        prefs?: Record<string, unknown>;
    };
    const incoming = body.prefs;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
        return apiResult({ ok: false, error: "validation.required" });
    }

    const merged: NotificationPrefs = { ...parseNotificationPrefs(await storedPrefs(user.id)) };
    for (const [type, enabled] of Object.entries(incoming)) {
        if (isNotificationType(type) && typeof enabled === "boolean") {
            merged[type] = enabled;
        }
    }
    await db
        .update(schema.users)
        .set({ notificationPrefs: JSON.stringify(merged) })
        .where(eq(schema.users.id, user.id));
    return apiResult({ ok: true, prefs: resolveNotificationPrefs(merged) });
}

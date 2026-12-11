/**
 * Familee - route handler for the bell: list the notifications, mark them read.
 *
 * GET /api/notifications returns the newest fifty with the unread count. POST with
 * `{id}` marks one read, with `{}` (or no id) marks all read. The texts were localized
 * for the recipient when the notification was raised (lib/notify.ts).
 */

import { apiResult } from "@/i18n/server-messages";
import { listNotifications, markNotificationsRead, unreadNotificationCount } from "@/lib/notify";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return apiResult({ ok: false, error: "auth.needSignIn" });

    const items = await listNotifications(user.id);
    return apiResult({ ok: true, items, unread: await unreadNotificationCount(user.id) });
}

export async function POST(request: Request) {
    const user = await getCurrentUser();
    if (!user) return apiResult({ ok: false, error: "auth.needSignIn" });

    const body = (await request.json().catch(() => ({}))) as { id?: string };
    await markNotificationsRead(user.id, body.id ?? null);
    return apiResult({ ok: true, unread: await unreadNotificationCount(user.id) });
}

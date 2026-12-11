/**
 * Familee - the notification bell in the top bar (server part).
 *
 * Reads the newest notifications of the signed-in person and passes them to the menu
 * (components/layout/notification-menu.tsx), which only shows and marks them read.
 */

import { getLocale, getTranslations } from "next-intl/server";

import { NotificationMenu, type NotificationMenuItem } from "@/components/layout/notification-menu";
import { listNotifications, unreadNotificationCount } from "@/lib/notify";
import { getCurrentUser } from "@/lib/session";

export async function NotificationBell() {
    const user = await getCurrentUser();
    if (!user) return null;
    const t = await getTranslations();
    const locale = await getLocale();
    const [rows, unread] = await Promise.all([
        listNotifications(user.id),
        unreadNotificationCount(user.id),
    ]);
    const whenFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
    const items: NotificationMenuItem[] = rows.map((row) => ({
        ...row,
        when: whenFormat.format(row.createdAt),
    }));
    return (
        <NotificationMenu
            label={t("notifications.title")}
            emptyLabel={t("notifications.empty")}
            markAllLabel={t("notifications.markAll")}
            items={items}
            unread={unread}
        />
    );
}

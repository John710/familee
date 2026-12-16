"use client";
import { useLocale, useTranslations } from "next-intl";
/** Familee notification transport, with upcoming birthdays supplied by the server adapter. */
import { useCallback } from "react";
import {
    type BirthdayItem,
    NotificationBell,
    type NotificationFeed,
} from "@/components/layout/notification-bell";
import { useRouter } from "@/i18n/navigation";
import { localizedPath } from "@/i18n/paths";
import { shellLabels } from "@/lib/shell-types";

interface Item {
    id: string;
    title: string;
    message: string;
    href: string;
    read: boolean;
    createdAt: string;
}
export function HeaderNotifications({ birthdays }: { birthdays: BirthdayItem[] }) {
    const locale = useLocale();
    const labels = shellLabels(useTranslations("shell"));
    const router = useRouter();
    const load = useCallback(
        async (signal: AbortSignal): Promise<NotificationFeed> => {
            const response = await fetch("/api/notifications", { signal });
            const data = (await response.json()) as { ok: boolean; items: Item[]; unread: number };
            if (!response.ok || !data.ok) throw new Error("Cannot load notifications");
            const format = new Intl.DateTimeFormat(locale, {
                dateStyle: "medium",
                timeStyle: "short",
            });
            return {
                unread: data.unread,
                birthdays: birthdays.map((item) => ({
                    ...item,
                    href: localizedPath(locale, item.href),
                })),
                items: data.items.map((item) => ({
                    id: item.id,
                    title: item.title,
                    body: item.message,
                    href: item.href,
                    read: item.read,
                    when: format.format(new Date(item.createdAt)),
                })),
            };
        },
        [locale, birthdays],
    );
    const markRead = useCallback(async (id: string | number | null) => {
        const response = await fetch("/api/notifications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(id === null ? {} : { id }),
        });
        const data = (await response.json()) as { ok: boolean };
        if (!response.ok || !data.ok) throw new Error("Cannot mark notifications");
    }, []);
    return (
        <NotificationBell
            labels={labels}
            load={load}
            markRead={markRead}
            navigate={(href) => router.push(href)}
        />
    );
}

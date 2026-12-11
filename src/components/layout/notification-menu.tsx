"use client";

/**
 * Familee - the bell in the top bar: the notifications about tree activity.
 *
 * A disclosure like the birthday bell: a button that shows or hides a list. Opening the
 * list does not mark anything read; following a notification marks that one read, and the
 * header button marks all read. The list is computed on the server (lib/notify.ts); this
 * part only shows it and keeps it open or shut.
 */

import { Bell } from "lucide-react";
import { useId, useState } from "react";

import { Tooltip } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import type { NotificationListItem } from "@/lib/notify";
import { useDismissable } from "@/lib/use-dismissable";

/** One notification as the menu receives it: the moment already formatted on the server. */
export type NotificationMenuItem = Omit<NotificationListItem, "createdAt"> & { when: string };

async function markRead(id: string | null): Promise<void> {
    try {
        await fetch("/api/notifications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(id ? { id } : {}),
        });
    } catch {
        // The badge refreshes on the next page load; a failed mark is not a blocker.
    }
}

export function NotificationMenu({
    label,
    emptyLabel,
    markAllLabel,
    items,
    unread,
}: {
    label: string;
    emptyLabel: string;
    markAllLabel: string;
    items: NotificationMenuItem[];
    unread: number;
}) {
    const listId = useId();
    const { open, toggle, ref } = useDismissable();
    const [count, setCount] = useState(unread);
    const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set());

    function onMarkAll() {
        setCount(0);
        setReadIds(new Set(items.map((item) => item.id)));
        void markRead(null);
    }

    return (
        <div ref={ref} className="relative">
            <Tooltip label={label}>
                <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-square relative"
                    aria-label={label}
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={toggle}
                >
                    <Bell className="size-4" />
                    {count > 0 && (
                        <span className="badge badge-primary badge-xs absolute -top-1 -right-1">
                            {count}
                        </span>
                    )}
                </button>
            </Tooltip>

            {open && (
                <section
                    id={listId}
                    aria-label={label}
                    className="card card-border bg-base-100 absolute right-0 z-30 mt-2 w-80 p-2 shadow-lg"
                >
                    <div className="flex items-center justify-between px-2 pt-1 pb-2">
                        <p className="text-sm font-medium">{label}</p>
                        {count > 0 && (
                            <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={onMarkAll}
                            >
                                {markAllLabel}
                            </button>
                        )}
                    </div>
                    {items.length === 0 ? (
                        <p className="text-base-content/60 px-2 pb-2 text-sm">{emptyLabel}</p>
                    ) : (
                        <ul className="flex max-h-80 flex-col overflow-y-auto">
                            {items.map((item) => {
                                const read = item.read || readIds.has(item.id);
                                return (
                                    <li key={item.id}>
                                        <Link
                                            href={item.href}
                                            className="rounded-field hover:bg-base-200 flex flex-col gap-0.5 px-2 py-2"
                                            onClick={() => {
                                                if (!read) {
                                                    setCount((value) => Math.max(0, value - 1));
                                                    setReadIds((prev) =>
                                                        new Set(prev).add(item.id),
                                                    );
                                                    void markRead(item.id);
                                                }
                                            }}
                                        >
                                            <span
                                                className={`text-sm ${read ? "font-normal" : "font-medium"}`}
                                            >
                                                {item.title}
                                            </span>
                                            <span className="text-base-content/60 text-xs">
                                                {item.message} · {item.when}
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            )}
        </div>
    );
}

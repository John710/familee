"use client";

/**
 * Familee - the per-source notification switches of the profile.
 *
 * Every source the audit hook can raise (lib/notify-types.ts) gets a switch, grouped by area;
 * flipping one saves immediately (a single-type PATCH that merges server-side) and the server
 * drops the muted sources for this user. Absent means on, so a source added later rings until
 * the owner turns it off here.
 */

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import {
    NOTIFICATION_GROUPS,
    NOTIFICATION_SOURCES,
    type NotificationPrefs,
} from "@/lib/notify-types";

export function NotificationPrefsSection() {
    const t = useTranslations();
    const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
    const [error, setError] = useState(false);
    const [closed, setClosed] = useState<Record<string, boolean>>({});

    useEffect(() => {
        let active = true;
        void (async () => {
            try {
                const response = await fetch("/api/profile/notification-prefs");
                const data = (await response.json()) as { prefs?: NotificationPrefs };
                if (active) setPrefs(data.prefs ?? {});
            } catch {
                if (active) setError(true);
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    async function toggle(type: string, enabled: boolean) {
        const previous = prefs;
        setError(false);
        setPrefs((current) => ({ ...(current ?? {}), [type]: enabled }));
        try {
            const response = await fetch("/api/profile/notification-prefs", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prefs: { [type]: enabled } }),
            });
            if (!response.ok) throw new Error("save failed");
        } catch {
            setPrefs(previous);
            setError(true);
        }
    }

    if (prefs === null && !error) return null;

    return (
        <section className="flex min-w-0 flex-col gap-4">
            <div>
                <h2 className="text-lg font-semibold">{t("profile.notificationsPrefsTitle")}</h2>
                <p className="text-base-content/60 text-sm">
                    {t("profile.notificationsPrefsHint")}
                </p>
            </div>

            <div className="rounded-box border-base-300 bg-base-100 flex flex-col gap-3 border px-4 py-3">
                {NOTIFICATION_GROUPS.map((group) => {
                    const isClosed = closed[group.id] === true;
                    return (
                        <div key={group.id} className="flex flex-col gap-1">
                            <button
                                type="button"
                                className="flex w-full items-center gap-1.5 text-left"
                                aria-expanded={!isClosed}
                                onClick={() =>
                                    setClosed((current) => ({ ...current, [group.id]: !isClosed }))
                                }
                            >
                                <ChevronDown
                                    className={`text-base-content/50 size-4 shrink-0 transition-transform ${isClosed ? "-rotate-90" : ""}`}
                                    aria-hidden
                                />
                                <span className="text-base-content/60 text-xs font-medium tracking-wide uppercase">
                                    {t(group.labelKey as "profile.notifGroups.people")}
                                </span>
                            </button>
                            {!isClosed && (
                                <ul className="flex flex-col">
                                    {NOTIFICATION_SOURCES.filter(
                                        (entry) => entry.group === group.id,
                                    ).map((entry) => (
                                        <li
                                            key={entry.type}
                                            className="rounded-field flex items-center gap-3 px-1 py-1.5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm">
                                                    {t(
                                                        entry.labelKey as "profile.notifSources.person_created",
                                                    )}
                                                </p>
                                                <p className="text-base-content/55 text-xs">
                                                    {t(
                                                        entry.hintKey as "profile.notifHints.person_created",
                                                    )}
                                                </p>
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="toggle toggle-primary toggle-sm shrink-0"
                                                checked={prefs?.[entry.type] !== false}
                                                onChange={(event) =>
                                                    void toggle(entry.type, event.target.checked)
                                                }
                                                aria-label={t(
                                                    entry.labelKey as "profile.notifSources.person_created",
                                                )}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    );
                })}
            </div>

            {error && (
                <p role="alert" className="text-error text-sm">
                    {t("errors.generic")}
                </p>
            )}
        </section>
    );
}

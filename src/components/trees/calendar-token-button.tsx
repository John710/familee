"use client";

/**
 * Familee - gives the calendar feed of a tree a new address.
 *
 * The address is the key to the feed: every member sees it, and a member who has been removed
 * keeps it. An administrator retires it here; the calendars that use the old address stop
 * updating, so the dialog says so before anything changes.
 */

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { rotateCalendarTokenAction } from "@/lib/api/trees";

export function CalendarTokenButton({ slug }: { slug: string }) {
    const t = useTranslations();
    const confirm = useConfirm();
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    async function rotate() {
        const ok = await confirm({
            title: t("calendar.newAddressTitle"),
            description: t("calendar.newAddressConfirm"),
            confirmLabel: t("calendar.newAddress"),
            danger: true,
        });
        if (!ok) return;
        setError(null);
        startTransition(async () => {
            const result = await rotateCalendarTokenAction({ slug });
            if (!result.ok) {
                setError(result.message ?? t(result.error as Parameters<typeof t>[0]));
                return;
            }
            router.refresh();
        });
    }

    return (
        <div className="flex flex-col items-start gap-1">
            <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={rotate}
                disabled={pending}
            >
                <RefreshCw className="size-4" aria-hidden="true" />
                {t("calendar.newAddress")}
            </button>

            {error && (
                <p role="alert" className="text-error text-xs">
                    {error}
                </p>
            )}
        </div>
    );
}

"use client";

/**
 * Familee - the profile menu in the top bar.
 *
 * A client component, so that it closes through `useDismissable` when the page changes, when the
 * person clicks anywhere else, and on Escape. The header itself is not re-rendered by a
 * navigation, so a native <details> element would stay open.
 */

import { Settings, UserRound } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { Tooltip } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { useDismissable } from "@/lib/use-dismissable";

export function ProfileMenu({
    label,
    title,
    profileLabel,
}: {
    label: string;
    title: string;
    profileLabel: string;
}) {
    const { open, toggle, ref } = useDismissable();

    return (
        <div ref={ref} className="relative">
            <Tooltip label={title}>
                <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-circle"
                    aria-label={label}
                    aria-expanded={open}
                    onClick={toggle}
                >
                    <UserRound className="size-5" />
                </button>
            </Tooltip>

            {open && (
                <div className="card card-border bg-base-100 absolute right-0 z-30 mt-2 w-64 overflow-hidden shadow-lg">
                    <div className="border-base-300 flex items-center gap-3 border-b px-4 py-3">
                        <span className="bg-primary/15 text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
                            <UserRound className="size-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
                    </div>
                    <ul className="flex flex-col p-1.5">
                        <li>
                            <Link
                                href="/profile"
                                className="rounded-field hover:bg-base-200 flex items-center gap-3 px-3 py-2 text-sm transition-colors"
                            >
                                <Settings
                                    className="text-base-content/60 size-4"
                                    aria-hidden="true"
                                />
                                {profileLabel}
                            </Link>
                        </li>
                        <li className="border-base-300 mt-1 border-t pt-1">
                            <SignOutButton />
                        </li>
                    </ul>
                </div>
            )}
        </div>
    );
}

"use client";

/**
 * Familee - the profile menu in the top bar.
 *
 * A client component, so that it closes through `useDismissable` when the page changes, when the
 * person clicks anywhere else, and on Escape. The language is a collapsible sub-item (it shows the
 * current code and opens on click), so a list of many languages does not unfold at once.
 */

import { Check, ChevronDown, CircleAlert, Languages, Star, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { Tooltip } from "@/components/ui/tooltip";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { rememberLocale } from "@/i18n/remember-locale";
import { locales } from "@/i18n/routing";
import { ISSUES_URL, REPOSITORY_URL } from "@/lib/app-version";
import { useDismissable } from "@/lib/use-dismissable";
import { cn } from "@/lib/utils";

export function ProfileMenu({
    title,
    localeLabels,
}: {
    title: string;
    localeLabels: Record<string, string>;
}) {
    const t = useTranslations();
    const tLocale = useTranslations("locale");
    const activeLocale = useLocale();
    const router = useRouter();
    const currentPath = usePathname();
    const [langOpen, setLangOpen] = useState(false);
    const [, startTransition] = useTransition();
    const { open, toggle, ref } = useDismissable();

    // The closed menu also folds the language list.
    useEffect(() => {
        if (!open) setLangOpen(false);
    }, [open]);

    async function switchTo(locale: string) {
        if (locale === activeLocale) return;
        await rememberLocale(locale);
        startTransition(() => {
            router.replace(currentPath, { locale });
        });
    }

    return (
        <div ref={ref} className="relative">
            <Tooltip label={title}>
                <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-circle"
                    aria-label={t("profile.title")}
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
                                <UserRound
                                    className="text-base-content/60 size-4"
                                    aria-hidden="true"
                                />
                                {t("profile.title")}
                            </Link>
                        </li>
                        <li>
                            <a
                                href={REPOSITORY_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-field hover:bg-base-200 flex items-center gap-3 px-3 py-2 text-sm transition-colors"
                            >
                                <Star className="text-base-content/60 size-4" aria-hidden="true" />
                                {t("github.star")}
                            </a>
                        </li>
                        <li>
                            <a
                                href={ISSUES_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-field hover:bg-base-200 flex items-center gap-3 px-3 py-2 text-sm transition-colors"
                            >
                                <CircleAlert
                                    className="text-base-content/60 size-4"
                                    aria-hidden="true"
                                />
                                {t("github.issue")}
                            </a>
                        </li>
                        <li className="border-base-300 mt-1 border-t pt-1">
                            <button
                                type="button"
                                className="rounded-field hover:bg-base-200 flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors"
                                aria-expanded={langOpen}
                                onClick={() => setLangOpen((value) => !value)}
                            >
                                <Languages
                                    className="text-base-content/60 size-4"
                                    aria-hidden="true"
                                />
                                <span className="flex-1">{tLocale("label")}</span>
                                <span className="text-base-content/60 text-xs uppercase">
                                    {activeLocale}
                                </span>
                                <ChevronDown
                                    className={cn(
                                        "text-base-content/60 size-4 transition-transform",
                                        langOpen && "rotate-180",
                                    )}
                                    aria-hidden="true"
                                />
                            </button>
                        </li>
                        {langOpen && (
                            <li>
                                <ul className="flex max-h-64 flex-col overflow-y-auto pl-6">
                                    {locales.map((locale) => (
                                        <li key={locale}>
                                            <button
                                                type="button"
                                                onClick={() => void switchTo(locale)}
                                                className={cn(
                                                    "rounded-field hover:bg-base-200 flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors",
                                                    locale === activeLocale && "menu-active",
                                                )}
                                                aria-current={
                                                    locale === activeLocale ? "true" : undefined
                                                }
                                            >
                                                {localeLabels[locale] ?? locale}
                                                {locale === activeLocale && (
                                                    <Check className="size-4" aria-hidden="true" />
                                                )}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        )}
                    </ul>

                    <ul className="border-base-300 flex flex-col border-t p-1.5">
                        <li>
                            <SignOutButton />
                        </li>
                    </ul>
                </div>
            )}
        </div>
    );
}

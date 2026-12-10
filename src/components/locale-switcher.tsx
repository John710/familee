"use client";

/**
 * Familee - switching the language
 *
 * The list of languages comes from src/i18n/routing.ts, so a new language
 * appears here by itself, without editing this file.
 *
 * A client dropdown rather than a native <details>: the menu closes through `useDismissable`
 * (a click elsewhere, Escape, a change of page), and Escape returns the focus to the button.
 */

import { Check, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useTransition } from "react";

import { Tooltip } from "@/components/ui/tooltip";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localeCookieName, locales } from "@/i18n/routing";
import { useDismissable } from "@/lib/use-dismissable";
import { cn } from "@/lib/utils";

/** The part of the Cookie Store API used here: the browser type may be missing from the lib. */
type CookieStoreLike = {
    set: (init: {
        name: string;
        value: string;
        path?: string;
        maxAge?: number;
        sameSite?: "lax" | "strict" | "none";
    }) => Promise<void>;
};

/**
 * Remembers the chosen language. It must land before the navigation in switchTo, because the
 * unprefixed address of the default language does not refresh the cookie on its own.
 *
 * The Cookie Store API is used where the browser has it; the plain assignment is the fallback for
 * one without it (the linter prefers the API, hence the one ignore below).
 */
async function rememberLocale(locale: string) {
    const store = (globalThis as { cookieStore?: CookieStoreLike }).cookieStore;
    if (store) {
        await store.set({
            name: localeCookieName,
            value: locale,
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
            sameSite: "lax",
        });
        return;
    }

    // biome-ignore lint/suspicious/noDocumentCookie: the fallback for a browser without the Cookie Store API
    document.cookie = `${localeCookieName}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function LocaleSwitcher({ labels }: { labels: Record<string, string> }) {
    const t = useTranslations("locale");
    const activeLocale = useLocale();
    const router = useRouter();
    const currentPath = usePathname();
    const [isPending, startTransition] = useTransition();
    // Escape puts the focus back where it was, as a menu should.
    const buttonRef = useRef<HTMLButtonElement>(null);
    const { open, toggle, close, ref } = useDismissable(() => buttonRef.current?.focus());

    async function switchTo(locale: (typeof locales)[number]) {
        close();
        if (locale === activeLocale) return;

        // The cookie has to land before the navigation below: the unprefixed address of the
        // default language does not refresh it, so without this a switch back to the default
        // language would be sent back to the other one.
        await rememberLocale(locale);

        startTransition(() => {
            // currentPath is without the language prefix, the router adds it.
            router.replace(currentPath, { locale });
        });
    }

    return (
        <div ref={ref} className="relative">
            <Tooltip label={t("label")}>
                <button
                    ref={buttonRef}
                    type="button"
                    className={cn("btn btn-ghost btn-sm gap-2", isPending && "pointer-events-none")}
                    aria-label={t("label")}
                    aria-expanded={open}
                    aria-controls={open ? "locale-menu" : undefined}
                    onClick={toggle}
                >
                    <Languages className="size-4" />
                    <span className="hidden text-xs font-medium tracking-wide uppercase sm:inline">
                        {activeLocale}
                    </span>
                </button>
            </Tooltip>

            {open && (
                <ul
                    id="locale-menu"
                    className="menu rounded-box bg-base-100 ring-base-300 absolute right-0 z-30 mt-2 w-48 p-2 shadow-lg ring-1"
                >
                    {locales.map((locale) => (
                        <li key={locale}>
                            <button
                                type="button"
                                onClick={() => void switchTo(locale)}
                                className="flex items-center justify-between gap-2"
                                aria-current={locale === activeLocale ? "true" : undefined}
                            >
                                {labels[locale] ?? locale}
                                {locale === activeLocale && <Check className="size-4" />}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

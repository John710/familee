/**
 * Familee - remembering the chosen language in a cookie.
 *
 * It must land before a navigation: the unprefixed address of the default language does not refresh
 * the cookie on its own. The Cookie Store API is used where the browser has it; the plain assignment
 * is the fallback for one without it (the linter prefers the API, hence the one ignore below).
 */

import { localeCookieName } from "@/i18n/routing";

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

export async function rememberLocale(locale: string) {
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

/**
 * Familee - translating on the server for API responses
 *
 * Route handlers live outside the [locale] segment, so next-intl cannot see the path prefix.
 * The locale is resolved from the locale cookie, then the referer path (a fetch from a localized
 * page carries it), then Accept-Language, then the base language. This is the same helper as
 * in HomeHub (src/i18n/server-messages.ts), adapted to the familee cookie and base language.
 */

import { cookies, headers } from "next/headers";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { defaultLocale, localeCookieName, routing } from "./routing";

function isSupported(value: string | null | undefined): string | undefined {
    if (!value || !hasLocale(routing.locales, value)) return undefined;
    return value;
}

function fromAcceptLanguage(value: string | null): string | undefined {
    if (!value) return undefined;
    for (const part of value.split(",")) {
        const tag = part.split(";")[0]?.trim();
        const exact = isSupported(tag);
        if (exact) return exact;
        const base = isSupported(tag?.split("-")[0]);
        if (base) return base;
    }
    return undefined;
}

/** The language of the current API request, as the reader's browser presents it. */
export async function resolveServerLocale(): Promise<string> {
    const fromCookie = isSupported((await cookies()).get(localeCookieName)?.value);
    if (fromCookie) return fromCookie;

    const requestHeaders = await headers();
    const referer = requestHeaders.get("referer");
    if (referer) {
        try {
            const first = new URL(referer).pathname.split("/").filter(Boolean)[0];
            const fromReferer = isSupported(first);
            if (fromReferer) return fromReferer;
        } catch {
            // A malformed referer is ignored; the header below still applies.
        }
    }

    return fromAcceptLanguage(requestHeaders.get("accept-language")) ?? defaultLocale;
}

type MessageValues = Record<string, string | number | boolean | Date>;

/** A message-key translation in the requester's language. */
export async function localizedMessage(key: string, values?: MessageValues): Promise<string> {
    const locale = await resolveServerLocale();
    const t = await getTranslations({ locale });
    // The keys here are runtime data (route error keys), so the typed translator is loosened:
    // a missing key still falls back per i18n/request.ts, never throws.
    const translate = t as unknown as (key: string, values?: MessageValues) => string;
    return translate(key, values);
}

/**
 * The stable code of a message key, for the uniform error envelope:
 * "auth.needSignIn" -> "AUTH_NEED_SIGN_IN", "errors.generic" -> "GENERIC",
 * "media.errors.failed" -> "MEDIA_FAILED" (a segment named "errors" is dropped).
 */
export function codeForKey(key: string): string {
    return key
        .split(".")
        .filter((part) => part !== "errors")
        .map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1_$2"))
        .join("_")
        .toUpperCase();
}

/**
 * A service result as an API response, in the uniform envelope: successes pass through
 * unchanged; a failure keeps its extra fields and gains the code and the localized message
 * next to the `ok: false` flag. The HTTP status stays 200 for service results, as before —
 * the routes with proper statuses (the photo uploads) use their own reply() instead.
 */
export async function apiResult(
    result: {
        ok: boolean;
        error?: string;
        [key: string]: unknown;
    },
    init?: { status?: number; headers?: Record<string, string> },
): Promise<Response> {
    if (result.ok) return Response.json(result, init);
    const { error, ok: _ignored, ...rest } = result;
    const key = typeof error === "string" ? error : "errors.generic";
    return Response.json(
        {
            ok: false,
            error: codeForKey(key),
            message: await localizedMessage(key),
            ...rest,
        },
        init,
    );
}

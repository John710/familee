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
 * The HTTP status of a service error key (the suite's strict envelope):
 * need-sign-in 401, no-permission 403, any `*notFound` 404, validation 400,
 * the generic catch-all 500, everything else 400.
 */
export function statusForErrorKey(key: string): number {
    if (key === "auth.needSignIn") return 401;
    if (key === "auth.noPermission") return 403;
    if (key.toLowerCase().endsWith("notfound")) return 404;
    if (key === "errors.generic") return 500;
    return 400;
}

/**
 * A service result as an API response, in the suite's strict envelope
 * `{error: "CODE", message}` (as in HomeHub/FinApp): successes pass through
 * unchanged; a failure keeps its extra fields, drops the internal `ok` flag,
 * and carries the code plus the localized message at a real HTTP status
 * (derived from the error key unless the route pins one). The browser client
 * (lib/api/client.ts) puts `ok: false` back on for the components' sake.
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
            error: codeForKey(key),
            message: await localizedMessage(key),
            ...rest,
        },
        { ...init, status: init?.status ?? statusForErrorKey(key) },
    );
}

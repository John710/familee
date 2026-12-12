/**
 * Familee - detecting the language of a request, and guarding the API's mutations
 *
 * The proxy (Next.js 16 calls the request hook "proxy"; the file was middleware.ts before) does
 * three things: it works out the language (the cookie, then Accept-Language) and rewrites the path
 * onto the internal [locale] segment; Russian stays without a prefix, English lives at /en. For
 * /api/* it also refuses mutating requests from untrusted browser origins (lib/mutation-origin.ts,
 * the HomeHub pattern) — the auth endpoints keep better-auth's own origin check.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import { routing } from "@/i18n/routing";
import { rejectUntrustedMutation } from "@/lib/mutation-origin";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (pathname.startsWith("/api/")) {
        const method = request.method.toUpperCase();
        const mutating = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
        if (mutating && !pathname.startsWith("/api/auth/")) {
            const rejected = rejectUntrustedMutation(request);
            if (rejected) return rejected;
        }
        return NextResponse.next();
    }
    return intl(request);
}

export const config = {
    /**
     * Left alone:
     *   /_next/... - the Next.js build,
     *   anything with a dot in the name - favicon.ico, robots.txt, manifest.
     * /api/... runs the origin guard above and is never localized.
     */
    matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};

/**
 * Familee - cookie-authenticated API mutations accept only trusted browser origins
 *
 * The suite pattern from HomeHub's lib/mutation-origin.ts: the session cookie rides
 * along on same-site requests, so a mutating /api/* call must come from the archive's
 * own origin (BETTER_AUTH_URL, plus TRUSTED_ORIGINS for sibling deployments) or carry
 * no browser origin at all (a non-browser client). With no trusted origin configured,
 * the request's own host is the origin. Fetch Metadata covers browsers that send no
 * Origin: cross-site and same-site(but not same-origin) requests without one are
 * refused; same-origin and none pass.
 */

import { env } from "@/lib/env";

const trusted = new Set(
    [env.BETTER_AUTH_URL, ...env.TRUSTED_ORIGINS.split(",")]
        .map((value) => (value ?? "").trim())
        .filter(Boolean)
        .map((value) => {
            try {
                return new URL(value).origin;
            } catch {
                return "";
            }
        })
        .filter(Boolean),
);

/** The rejection response, or null when the mutation may proceed. */
export function rejectUntrustedMutation(request: Request): Response | null {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    let allowed: boolean;
    if (origin !== null) {
        allowed = trusted.has(origin);
        if (!allowed && trusted.size === 0) {
            // No configured origin: the site itself is the only trusted origin.
            try {
                const host = request.headers.get("host");
                allowed = host !== null && new URL(origin).host === host;
            } catch {
                allowed = false;
            }
        }
    } else {
        allowed = site !== "cross-site" && site !== "same-site";
    }
    if (!allowed) {
        return Response.json({ error: "FORBIDDEN", message: "Forbidden" }, { status: 403 });
    }
    return null;
}

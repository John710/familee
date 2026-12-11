/**
 * Familee - the birthdays of the key owner, for another app, authenticated by an API key
 *
 * Another app (HomeHub) has no browser session, so it sends a key as `Authorization: Bearer <key>`
 * (see src/lib/api-keys.ts). The list is the same cross-tree list the bell and the home page use
 * (birthdaysForUser in src/lib/birthdays.ts); only living people with an exact birth day take part.
 * The links are absolute, because the caller does not know this archive's origin.
 */

import { apiResult } from "@/i18n/server-messages";
import { authenticateApiKey } from "@/lib/api-keys";
import { birthdaysForUser } from "@/lib/birthdays";
import { env } from "@/lib/env";

/** How far ahead the endpoint looks by default, and the bounds of a caller's choice. */
const DEFAULT_DAYS = 14;
const MIN_DAYS = 1;
const MAX_DAYS = 365;

function clampDays(raw: string | null): number {
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_DAYS;
    return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.trunc(value)));
}

/**
 * The origin the caller must reach: the address the archive is published under. BETTER_AUTH_URL is
 * the full public origin (see .env.example); FAMILEE_HOST names only the domain, so a scheme is
 * added. Without either, the origin of this request is the best the server can say.
 */
function publicOrigin(request: Request): string {
    const configured = env.BETTER_AUTH_URL?.trim().replace(/\/$/, "");
    if (configured) return configured;

    const host = env.FAMILEE_HOST?.trim();
    if (host) return host.includes("://") ? host.replace(/\/$/, "") : `https://${host}`;

    return new URL(request.url).origin;
}

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function GET(request: Request) {
    const user = await authenticateApiKey(request);
    if (!user) {
        return apiResult(
            { ok: false, error: "auth.needSignIn" },
            { status: 401, headers: NO_STORE },
        );
    }

    const days = clampDays(new URL(request.url).searchParams.get("days"));
    const origin = publicOrigin(request);
    // The whole window goes out: the caller decides how many of the lines to show. The pictures are
    // addressed through the tree's calendar token, because the caller's browser has no session and
    // only the caller, who holds this app's key, is meant to follow the links.
    const entries = await birthdaysForUser(user.id, days, Number.MAX_SAFE_INTEGER, (tree) => {
        return `/api/calendar/${tree.calendarToken}/media`;
    });

    const items = entries.map((entry) => ({
        id: entry.personId,
        name: entry.name,
        date: entry.date,
        inDays: entry.inDays,
        turns: entry.turns,
        photoUrl: entry.photoUrl ? `${origin}${entry.photoUrl}` : null,
        href: `${origin}${entry.href}`,
        treeTitle: entry.treeTitle,
    }));

    return Response.json({ items }, { headers: NO_STORE });
}

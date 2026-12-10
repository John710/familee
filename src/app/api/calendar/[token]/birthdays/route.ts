/**
 * Familee - the birthdays of a tree, as JSON, for another app on the home network
 *
 * Like the iCalendar feed, the address carries the tree's own token (it lives in
 * familee.trees.calendar_token), because a client without a session has nothing else to show. An
 * unknown token gets the same answer as a tree that does not exist: nothing about the archive is
 * said to somebody who does not have the key.
 *
 * Only the living whose birthday is known to the day take part, through the same rule the feed and
 * the bell use (see lib/age.ts). `days` is how far ahead to look, clamped to a small range so one
 * caller cannot ask for the whole catalogue.
 */

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { todayIn, upcomingBirthdays } from "@/lib/age";
import { birthdayInput } from "@/lib/birthdays";
import { listPersonCards } from "@/lib/people";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How far ahead the endpoint looks by default, and the bounds of a caller's choice. */
const DEFAULT_DAYS = 14;
const MIN_DAYS = 1;
const MAX_DAYS = 365;

function clampDays(raw: string | null): number {
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_DAYS;
    return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.trunc(value)));
}

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    if (!UUID.test(token)) return new Response("Not found", { status: 404 });

    const [tree] = await db
        .select({
            id: schema.trees.id,
            slug: schema.trees.slug,
            title: schema.trees.title,
        })
        .from(schema.trees)
        .where(eq(schema.trees.calendarToken, token))
        .limit(1);
    if (!tree) return new Response("Not found", { status: 404 });

    const days = clampDays(new URL(request.url).searchParams.get("days"));
    const cards = await listPersonCards(tree.id);
    const items = upcomingBirthdays(
        // The caller has no session: the pictures are addressed through the same token as the feed.
        cards.map((card) => birthdayInput(card, tree.slug, `/api/calendar/${token}/media`)),
        todayIn(),
        days,
    ).map((entry) => ({
        id: entry.personId,
        name: entry.name,
        date: entry.date,
        inDays: entry.inDays,
        turns: entry.turns,
        photoUrl: entry.photoUrl,
        href: `/trees/${tree.slug}/persons/${entry.personId}`,
    }));

    return Response.json(
        { tree: tree.title, items },
        {
            headers: {
                "Cache-Control": "private, max-age=300",
                "X-Robots-Tag": "noindex",
            },
        },
    );
}

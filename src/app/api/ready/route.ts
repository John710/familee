/**
 * Familee - the readiness probe
 *
 * It asks the dependency a request needs to be answered: Postgres.
 * This is the endpoint the container healthcheck runs (docker-compose.build.yml),
 * so a container whose database is gone shows as unhealthy instead of pretending
 * to work. /api/health stays as the plain liveness probe that only says the
 * process is up. The body names the dependency and whether it answered, without
 * the error text, so the answer never leaks a connection string.
 */

import { sql } from "drizzle-orm";

import { db, schema } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
    const database = await reachable("the database", () =>
        db.select({ one: sql<number>`1` }).from(schema.users).limit(1),
    );
    const ready = database;

    return Response.json(
        {
            status: ready ? "ready" : "not-ready",
            checks: { database },
            time: new Date().toISOString(),
        },
        {
            status: ready ? 200 : 503,
            headers: { "cache-control": "no-store" },
        },
    );
}

/** Runs a check and turns a failure into a plain false, logging why on the server. */
async function reachable(what: string, run: () => Promise<unknown>): Promise<boolean> {
    try {
        await run();
        return true;
    } catch (error) {
        console.error(`ready: ${what} did not answer`, error);
        return false;
    }
}

/**
 * Familee - database-backed leases serialize short critical sections across requests and processes.
 *
 * The suite pattern from HomeHub's lib/db-lock.ts: the app_locks row is the lock. Acquiring
 * inserts a row under the resource's key (the unique index admits one holder), refreshes it
 * with a heartbeat while held, and a row untouched for two minutes may be taken over, so a
 * crashed holder cannot wedge the section forever. Releasing deletes only the holder's own
 * row (matched by token).
 */

import { createHash, randomUUID } from "node:crypto";

import { and, eq, lt } from "drizzle-orm";

import { db, schema } from "@/db";
import { isUniqueViolation } from "@/lib/db-errors";

/** How long a holder may go silent before its lease is taken over. */
const STALE_MS = 120_000;
/** How long acquiring waits for the current holder before giving up. */
const WAIT_MS = 15_000;

/** A bounded key: arbitrary resource names stay out of the indexed column (the HomeHub pattern). */
function lockKey(resource: string): string {
    return resource.length <= 191
        ? resource
        : `sha256:${createHash("sha256").update(resource).digest("hex")}`;
}

export async function acquireDbLock(resource: string): Promise<() => Promise<void>> {
    const key = lockKey(resource);
    const token = randomUUID();
    const deadline = Date.now() + WAIT_MS;
    for (;;) {
        try {
            await db.insert(schema.appLocks).values({
                id: randomUUID(),
                lockKey: key,
                token,
                updatedAt: new Date(),
            });
        } catch (error) {
            if (!isUniqueViolation(error)) throw error;
            await db
                .update(schema.appLocks)
                .set({ token, updatedAt: new Date() })
                .where(
                    and(
                        eq(schema.appLocks.lockKey, key),
                        lt(schema.appLocks.updatedAt, new Date(Date.now() - STALE_MS)),
                    ),
                );
        }
        const [row] = await db
            .select({ token: schema.appLocks.token })
            .from(schema.appLocks)
            .where(eq(schema.appLocks.lockKey, key))
            .limit(1);
        if (row?.token === token) break;
        if (Date.now() >= deadline) throw new Error("Resource is busy; retry the request");
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const owned = and(eq(schema.appLocks.lockKey, key), eq(schema.appLocks.token, token));
    const heartbeat = setInterval(() => {
        void db
            .update(schema.appLocks)
            .set({ updatedAt: new Date() })
            .where(owned)
            .catch(() => {});
    }, 15_000);
    heartbeat.unref();
    return async () => {
        clearInterval(heartbeat);
        await db.delete(schema.appLocks).where(owned);
    };
}

export async function withDbLock<T>(resource: string, operation: () => Promise<T>): Promise<T> {
    const release = await acquireDbLock(resource);
    try {
        return await operation();
    } finally {
        await release();
    }
}

/** Application storage binding for the shared database lease state machine. */

import { randomUUID } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { createDbLease } from "@/lib/db-lease";
import { isUniqueViolation } from "@/lib/sql-errors";
import { stateKey } from "@/lib/state-key";

export { DbLockBusyError } from "@/lib/db-lease";

const table = schema.appLocks;
const time = (value: number) => new Date(value);
const owned = (key: string, token: string) => and(eq(table.lockKey, key), eq(table.token, token));
export const { acquireDbLock, withDbLock } = createDbLease({
    key: (resource) => stateKey(resource),
    isUniqueViolation,
    insert: (key, token, now) =>
        db
            .insert(table)
            .values({ id: randomUUID(), lockKey: key, token: token, updatedAt: time(now) }),
    reclaim: (key, token, now, staleBefore) =>
        db
            .update(table)
            .set({ token: token, updatedAt: time(now) })
            .where(and(eq(table.lockKey, key), lt(table.updatedAt, time(staleBefore)))),
    async readToken(key) {
        const [row] = await db
            .select({ token: table.token })
            .from(table)
            .where(eq(table.lockKey, key))
            .limit(1);
        return row?.token;
    },
    touch: (key, token, now) =>
        db
            .update(table)
            .set({ updatedAt: time(now) })
            .where(owned(key, token)),
    remove: (key, token) => db.delete(table).where(owned(key, token)),
});

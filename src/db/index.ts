/**
 * Familee - the database connection, one driver per dialect (src/db/dialect.ts).
 *
 * The schema is carried by the dialect copies under schema-sqlite / schema-pg /
 * schema-mysql; src/db/schema.ts re-exports the active one. PostgreSQL keeps the
 * postgres.js driver (no native dependencies); SQLite uses better-sqlite3 with the
 * file in the data directory; MySQL/MariaDB uses mysql2.
 *
 * In dev mode Next.js reloads modules on every file change, so the pg client is
 * cached in globalThis to avoid exhausting the server's connections.
 */

import fs from "node:fs";
import path from "node:path";
import BetterSqlite3 from "better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { createPool as createMysqlPool } from "mysql2/promise";
import postgres from "postgres";
import { createNativeWriteBatch } from "@/lib/db-batch-adapters";

import { env } from "@/lib/env";

import { databaseUrl, dialect } from "./dialect";
import * as mysqlSchema from "./schema-mysql/index";
import * as pgSchema from "./schema-pg/index";
import * as sqliteSchema from "./schema-sqlite/index";

export { dialect } from "./dialect";
export { dialectSchema, schema } from "./schema";

type PgClient = ReturnType<typeof postgres>;

const globalForDb = globalThis as unknown as { famileePgClient?: PgClient };

function createPgClient(url: string): PgClient {
    return postgres(url, {
        /**
         * The database may be shared with other applications of the server, so the
         * pool is a modest one. The value comes from DATABASE_POOL_MAX.
         */
        max: env.DATABASE_POOL_MAX,
        idle_timeout: 30,
        connect_timeout: 10,

        /** NOTICE messages from the triggers have no place in the app logs. */
        onnotice: () => {},
    });
}

/**
 * The postgres.js client, present only on the pg dialect (the demo seed reserves a
 * connection from it; every other dialect seeds through the builder instead).
 */
export const client: PgClient | undefined =
    dialect === "pg" ? (globalForDb.famileePgClient ?? createPgClient(databaseUrl)) : undefined;
if (dialect === "pg" && env.NODE_ENV !== "production" && client) {
    globalForDb.famileePgClient = client;
}

function resolveDbFile(url: string): string {
    const file = url.replace(/^file:/, "");
    return path.isAbsolute(file)
        ? file
        : path.resolve(/* turbopackIgnore: true */ process.cwd(), file);
}

let dbImpl: unknown;
let atomicWrites: ReturnType<typeof createNativeWriteBatch>;

export { atomicWrites as writeBatch };

if (dialect === "pg" && client) {
    atomicWrites = createNativeWriteBatch("postgres-js", client);
    dbImpl = drizzlePg(client, {
        schema: pgSchema,
        casing: "snake_case",
        logger: env.NODE_ENV !== "production",
    });
} else if (dialect === "mysql") {
    const pool = createMysqlPool(databaseUrl);
    dbImpl = drizzleMysql(pool, { schema: mysqlSchema, mode: "default" });
    atomicWrites = createNativeWriteBatch("mysql", pool);
} else {
    const dbFile = resolveDbFile(databaseUrl);
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const sqlite = new BetterSqlite3(dbFile);
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    dbImpl = drizzleSqlite(sqlite, { schema: sqliteSchema });
    atomicWrites = createNativeWriteBatch("sqlite", sqlite);
}

/**
 * The driver of the active dialect, typed as the sqlite one: the three schemas
 * are shape-identical conversions and every query goes through the builder, so
 * the app code is written once against this type.
 */
export const db = dbImpl as unknown as BetterSQLite3Database<typeof sqliteSchema>;

export type Database = typeof db;

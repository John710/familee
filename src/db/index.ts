/**
 * Familee - the database connection
 *
 * Postgres already runs on the server: the application connects to it and
 * never brings up a database container of its own. The connection string
 * comes from DATABASE_URL, the schema is familee.
 *
 * The postgres.js driver: no native dependencies, so the Docker image stays
 * small and builds without build-essential.
 */

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

type Client = ReturnType<typeof postgres>;

const connectionString = env.DATABASE_URL;

const isProduction = env.NODE_ENV === "production";

/**
 * In dev mode Next.js reloads the modules on every file change. Without
 * the cache in globalThis every rebuild would open a new pool and hit the
 * server's max_connections in no time.
 */
const globalForDb = globalThis as unknown as { famileeClient?: Client };

function createClient(url: string): Client {
    return postgres(url, {
        /**
         * The database is shared with other applications of the server, so the
         * pool is a modest one. The value comes from DATABASE_POOL_MAX.
         */
        max: env.DATABASE_POOL_MAX,
        idle_timeout: 30,
        connect_timeout: 10,

        /** NOTICE messages from the triggers have no place in the app logs. */
        onnotice: () => {},

        /**
         * Parsing dates and times is left to Drizzle: it replaces the
         * postgres.js parsers for date/time/timestamp itself, which is why
         * date arrives as a 'YYYY-MM-DD' string and timestamptz as a Date.
         */
    });
}

export const client: Client = globalForDb.famileeClient ?? createClient(connectionString);

if (!isProduction) {
    globalForDb.famileeClient = client;
}

export const db = drizzle(client, {
    schema,
    casing: "snake_case",
    logger: !isProduction,
});

export type Database = typeof db;

/** The database dialect of DATABASE_URL (expanded to sqlite/mysql in the dialect stage). */
export const dialect: "sqlite" | "pg" | "mysql" = "pg";

export * from "./schema";
export { schema };

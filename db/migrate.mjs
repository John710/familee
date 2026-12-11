#!/usr/bin/env node
/**
 * Familee - applying the migrations from inside the application image
 *
 * The container entrypoint (scripts/entrypoint.mjs) runs this before the server, so the
 * schema always matches the image: a deploy is `docker compose pull` and then `up -d`,
 * with no separate migration step to remember. The folder follows the DATABASE_URL
 * dialect: postgres -> db/migrations (the hand-written history, unchanged),
 * sqlite -> db/migrations-sqlite, mysql -> db/migrations-mysql (squashed baselines).
 *
 * Every migration records itself in schema_migrations, so only the versions not there
 * yet are applied. A database that already carries the schema but no journal (a
 * pre-existing install) is baseline-seeded instead of being migrated into collisions.
 *
 * By hand:
 *   DATABASE_URL=postgres://... node db/migrate.mjs
 */

import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL ?? "file:./data/familee.db";
const dialect = /^(postgres|postgresql):\/\//.test(url)
    ? "pg"
    : /^mysql:\/\//.test(url)
      ? "mysql"
      : "sqlite";

function migrationFiles(dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((file) => file.endsWith(".sql"))
        .sort()
        .map((file) => ({ version: file.slice(0, -4), file: path.join(dir, file) }));
}

/** How often the first connection is tried, and how long to wait between two tries. */
const connectAttempts = 5;
const connectDelayMs = 2000;

async function withRetries(label, fn) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await fn();
        } catch (error) {
            if (attempt >= connectAttempts) throw error;
            const reason = error instanceof Error ? error.message : String(error);
            console.error(
                `${label}: no connection yet (${reason}), try ${attempt} of ${connectAttempts}`,
            );
            await new Promise((resolve) => setTimeout(resolve, connectDelayMs));
        }
    }
}

// ─── PostgreSQL: the original runner, unchanged ─────────────────────────────

async function migratePg() {
    const postgres = (await import("postgres")).default;
    const migrationsDir = path.join(here, "migrations");
    const files = migrationFiles(migrationsDir);
    if (files.length === 0) throw new Error(`migrate: no .sql files in ${migrationsDir}`);

    /** Any number works, as long as every instance of the application uses it. */
    const lockKey = 4257013009;

    async function appliedVersions(client) {
        const [table] = await client`
            select to_regclass('familee.schema_migrations') is not null as present
        `;
        if (!table.present) return new Set();
        const rows = await client`select version from familee.schema_migrations`;
        return new Set(rows.map((row) => row.version));
    }

    function describe(error, text) {
        if (!(error instanceof Error)) return [String(error)];
        const lines = [error.message];
        if (error.detail) lines.push(`detail: ${error.detail}`);
        if (error.hint) lines.push(`hint: ${error.hint}`);
        if (error.where) lines.push(`where: ${error.where}`);
        if (error.position) {
            const offset = Number(error.position);
            const line =
                text && Number.isInteger(offset)
                    ? `, line ${text.slice(0, offset - 1).split("\n").length}`
                    : "";
            lines.push(`position: ${error.position}${line}`);
        }
        return lines;
    }

    const sql = postgres(url, {
        max: 1,
        idle_timeout: 5,
        connect_timeout: 10,
        onnotice: () => {},
    });

    let current = null;
    let currentText = null;
    try {
        await withRetries("migrate", async () => {
            await sql`select 1`;
        });
        await sql`select pg_advisory_lock(${lockKey})`;

        const applied = await appliedVersions(sql);
        let count = 0;
        for (const { version, file } of files) {
            if (applied.has(version)) continue;
            console.log(`-> ${path.basename(file)}`);
            current = file;
            currentText = readFileSync(file, "utf8");
            /* .simple() sends the file as one simple query: a migration holds
               several statements and opens and closes its own transaction. */
            await sql.unsafe(currentText).simple();
            current = null;
            currentText = null;
            count += 1;
        }
        console.log(
            count === 0
                ? `migrate: the schema is up to date (${files.length} migrations)`
                : `migrate: applied ${count} migration(s)`,
        );
    } catch (error) {
        console.error(`migrate: ${current ? `failed on ${path.basename(current)}` : "failed"}`);
        for (const line of describe(error, currentText)) console.error(line);
        process.exitCode = 1;
    } finally {
        await sql.end({ timeout: 5 });
    }
}

// ─── SQLite ──────────────────────────────────────────────────────────────────

async function migrateSqlite() {
    const { default: Database } = await import("better-sqlite3");
    const file = url.replace(/^file:/, "");
    const dbFile = path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
    mkdirSync(path.dirname(dbFile), { recursive: true });
    const db = new Database(dbFile);
    try {
        const files = migrationFiles(path.join(here, "migrations-sqlite"));
        const [journalTable] = db
            .prepare(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'",
            )
            .all();
        const applied = journalTable
            ? new Set(
                  db
                      .prepare("SELECT version FROM schema_migrations")
                      .all()
                      .map((r) => r.version),
              )
            : new Set();
        const [usersTable] = db
            .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")
            .all();
        if (usersTable && applied.size === 0 && files.length > 0) {
            db.exec(
                "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY NOT NULL, applied_at integer NOT NULL DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)))",
            );
            const seed = db.prepare("INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)");
            for (const { version } of files) seed.run(version);
            console.log(`migrate: existing database baseline-seeded (${files.length} migrations)`);
            return;
        }
        let count = 0;
        for (const { version, file: filePath } of files) {
            if (applied.has(version)) continue;
            console.log(`-> ${path.basename(filePath)}`);
            const text = readFileSync(filePath, "utf8");
            db.transaction(() => {
                for (const statement of text.split("--> statement-breakpoint")) {
                    const trimmed = statement.trim();
                    if (trimmed) db.exec(trimmed);
                }
                db.prepare("INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)").run(
                    version,
                );
            })();
            count += 1;
        }
        console.log(
            count === 0
                ? `migrate: the schema is up to date (${files.length} migrations)`
                : `migrate: applied ${count} migration(s)`,
        );
    } finally {
        db.close();
    }
}

// ─── MySQL ───────────────────────────────────────────────────────────────────

async function migrateMysql() {
    const { createConnection } = await import("mysql2/promise");
    const files = migrationFiles(path.join(here, "migrations-mysql"));
    const conn = await withRetries("migrate", () =>
        createConnection({ uri: url, multipleStatements: true }),
    );
    try {
        try {
            const [journalRows] = await conn.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'schema_migrations'",
            );
            let applied = new Set();
            if (journalRows.length > 0) {
                const [versionRows] = await conn.execute("SELECT version FROM schema_migrations");
                applied = new Set(versionRows.map((r) => r.version));
            }
            const [tableRows] = await conn.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'",
            );

            if (tableRows.length > 0 && applied.size === 0 && files.length > 0) {
                await conn.execute(
                    "CREATE TABLE IF NOT EXISTS schema_migrations (version varchar(191) PRIMARY KEY NOT NULL, applied_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP)",
                );
                for (const { version } of files) {
                    await conn.execute(
                        "INSERT IGNORE INTO schema_migrations (version) VALUES (?)",
                        [version],
                    );
                }
                console.log(
                    `migrate: existing database baseline-seeded (${files.length} migrations)`,
                );
                return;
            }

            let count = 0;
            for (const { version, file } of files) {
                if (applied.has(version)) continue;
                console.log(`-> ${path.basename(file)}`);
                const text = readFileSync(file, "utf8").replaceAll("--> statement-breakpoint", "");
                await conn.query(text);
                await conn.execute("INSERT IGNORE INTO schema_migrations (version) VALUES (?)", [
                    version,
                ]);
                count += 1;
            }
            console.log(
                count === 0
                    ? `migrate: the schema is up to date (${files.length} migrations)`
                    : `migrate: applied ${count} migration(s)`,
            );
        } catch (error) {
            await conn.rollback().catch(() => undefined);
            throw error;
        }
    } finally {
        await conn.end();
    }
}

if (dialect === "pg") {
    await migratePg();
} else if (dialect === "mysql") {
    await migrateMysql();
} else {
    await migrateSqlite();
}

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
 * Every migration records itself in schema_migrations. A pre-existing install
 * without a journal is marked at its baseline. For SQLite and MySQL, reconcile
 * the known additions already stamped by older migrators against the real schema.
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

const baseline = "0000_baseline";
const reconciledMigrations = new Set([
    "0001_app_locks_and_invite_reservation",
    "0002_bootstrap_key",
    "0003_delivery_settings",
]);

function migrationStatements(text) {
    return text
        .split("--> statement-breakpoint")
        .map((statement) => statement.trim())
        .filter(Boolean);
}

/** Match the fixed additive DDL used by these migrations. Unknown DDL must never be skipped. */
function additiveObject(statement) {
    const column = /^ALTER TABLE [`"]?([A-Za-z0-9_]+)[`"]?\s+ADD COLUMN [`"]?([A-Za-z0-9_]+)/i.exec(
        statement,
    );
    if (column) return { type: "column", table: column[1], name: column[2] };
    const index =
        /^CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?[`"]?([A-Za-z0-9_]+)[`"]?\s+ON [`"]?([A-Za-z0-9_]+)/i.exec(
            statement,
        );
    if (index) return { type: "index", table: index[2], name: index[1] };
    const table = /^CREATE TABLE (?:IF NOT EXISTS )?[`"]?([A-Za-z0-9_]+)/i.exec(statement);
    if (table) return { type: "table", table: table[1], name: table[1] };
    throw new Error("Unrecognized additive Familee migration statement");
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
        const hasTable = db.prepare(
            "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?",
        );
        const hasIndex = db.prepare("SELECT 1 FROM pragma_index_list(?) WHERE name = ?");
        const hasColumn = db.prepare("SELECT 1 FROM pragma_table_info(?) WHERE name = ?");
        const objectExists = ({ type, table, name }) => {
            if (type === "table") return hasTable.get(table);
            return (type === "index" ? hasIndex : hasColumn).get(table, name);
        };

        db.pragma("busy_timeout = 15000");
        const count = db
            .transaction(() => {
                const applied = hasTable.get("schema_migrations")
                    ? new Set(
                          db
                              .prepare("SELECT version FROM schema_migrations")
                              .all()
                              .map((row) => row.version),
                      )
                    : new Set();
                if (hasTable.get("users") && applied.size === 0) {
                    db.exec(
                        "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY NOT NULL, applied_at integer NOT NULL DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)))",
                    );
                    db.prepare(
                        "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, unixepoch())",
                    ).run(baseline);
                    applied.add(baseline);
                }

                let changed = 0;
                for (const { version, file: filePath } of files) {
                    const verify = reconciledMigrations.has(version);
                    if (applied.has(version) && !verify) continue;
                    let installed = false;
                    for (const statement of migrationStatements(readFileSync(filePath, "utf8"))) {
                        if (verify && objectExists(additiveObject(statement))) continue;
                        db.exec(statement);
                        installed = true;
                    }
                    if (!applied.has(version)) {
                        db.prepare(
                            "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, unixepoch())",
                        ).run(version);
                        installed = true;
                    }
                    if (installed) {
                        console.log(`-> ${path.basename(filePath)}`);
                        changed += 1;
                    }
                }
                return changed;
            })
            .immediate();
        console.log(
            count === 0
                ? `migrate: the schema is up to date (${files.length} migrations)`
                : `migrate: applied or reconciled ${count} migration(s)`,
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
        // MySQL DDL auto-commits. A single connection owns the schema lock until it closes.
        const [[lock]] = await conn.query(
            "SELECT GET_LOCK(SHA2(CONCAT('familee-migrations:', DATABASE()), 256), 30) AS acquired",
        );
        if (Number(lock?.acquired) !== 1) throw new Error("Cannot acquire Familee migration lock");
        const [tableRows] = await conn.query(
            "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()",
        );
        const tables = new Set(tableRows.map((row) => row.name));
        const [columnRows] = await conn.query(
            "SELECT table_name AS tab, column_name AS name FROM information_schema.columns WHERE table_schema = DATABASE()",
        );
        const columns = new Set(columnRows.map((row) => `${row.tab}.${row.name}`));
        const [indexRows] = await conn.query(
            "SELECT DISTINCT table_name AS tab, index_name AS name FROM information_schema.statistics WHERE table_schema = DATABASE()",
        );
        const indexes = new Set(indexRows.map((row) => `${row.tab}.${row.name}`));
        const applied = tables.has("schema_migrations")
            ? new Set(
                  (await conn.query("SELECT version FROM schema_migrations"))[0].map(
                      (row) => row.version,
                  ),
              )
            : new Set();

        if (tables.has("users") && applied.size === 0) {
            await conn.query(
                "CREATE TABLE IF NOT EXISTS schema_migrations (version varchar(191) PRIMARY KEY NOT NULL, applied_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP)",
            );
            await conn.execute("INSERT IGNORE INTO schema_migrations (version) VALUES (?)", [
                baseline,
            ]);
            applied.add(baseline);
        }

        let count = 0;
        for (const { version, file } of files) {
            const verify = reconciledMigrations.has(version);
            if (applied.has(version) && !verify) continue;
            const text = readFileSync(file, "utf8");
            let installed = false;
            if (verify) {
                for (const statement of migrationStatements(text)) {
                    const { type, table, name } = additiveObject(statement);
                    const entries =
                        type === "table" ? tables : type === "index" ? indexes : columns;
                    const key = type === "table" ? table : `${table}.${name}`;
                    if (entries.has(key)) continue;
                    await conn.query(statement);
                    entries.add(key);
                    installed = true;
                }
            } else {
                await conn.query(text.replaceAll("--> statement-breakpoint", ""));
                installed = true;
            }
            if (!applied.has(version)) {
                await conn.execute("INSERT IGNORE INTO schema_migrations (version) VALUES (?)", [
                    version,
                ]);
                installed = true;
            }
            if (installed) {
                console.log(`-> ${path.basename(file)}`);
                count += 1;
            }
        }
        console.log(
            count === 0
                ? `migrate: the schema is up to date (${files.length} migrations)`
                : `migrate: applied or reconciled ${count} migration(s)`,
        );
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

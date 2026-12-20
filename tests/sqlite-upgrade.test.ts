/** The deployed migrator must repair old baselines without rewriting current data. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { it } from "node:test";
import Database from "better-sqlite3";

for (const state of ["no journal", "premature journal entries"] as const) {
    it(`adds missing schema objects and keeps SQLite data with ${state}`, () => {
        const directory = mkdtempSync(path.join(tmpdir(), "familee-sqlite-upgrade-"));
        const file = path.join(directory, "fixture.db");
        const database = new Database(file);
        try {
            database.exec(readFileSync("db/migrations-sqlite/0000_baseline.sql", "utf8"));
            database
                .prepare(
                    "INSERT INTO users (id, email, created_at, updated_at) VALUES (?, ?, ?, ?)",
                )
                .run("existing", "upgrade@example.test", 1_797_000_123_456, 1_797_000_234);
            if (state === "no journal") {
                database.exec("DROP TABLE schema_migrations");
            } else {
                database.exec("ALTER TABLE users ADD COLUMN vapid_public_key text");
                const put = database.prepare("INSERT INTO schema_migrations (version) VALUES (?)");
                for (const version of [
                    "0000_baseline",
                    "0001_app_locks_and_invite_reservation",
                    "0002_bootstrap_key",
                    "0003_delivery_settings",
                ]) {
                    put.run(version);
                }
            }

            for (let attempt = 0; attempt < 2; attempt++) {
                const child = spawnSync(process.execPath, ["db/migrate.mjs"], {
                    encoding: "utf8",
                    env: { ...process.env, DATABASE_URL: `file:${file}` },
                });
                assert.equal(child.status, 0, child.stderr);
                if (attempt === 1) assert.match(child.stdout, /schema is up to date/);
            }
            assert.deepEqual(
                database.prepare("SELECT email, created_at, updated_at FROM users").get(),
                {
                    email: "upgrade@example.test",
                    created_at: 1_797_000_123,
                    updated_at: 1_797_000_234,
                },
            );
            assert.ok(
                database
                    .prepare(
                        "SELECT 1 FROM pragma_table_info('users') WHERE name = 'vapid_subject'",
                    )
                    .get(),
            );
            assert.ok(
                database
                    .prepare(
                        "SELECT 1 FROM pragma_table_info('invitations') WHERE name = 'reserved_until'",
                    )
                    .get(),
            );
            assert.ok(
                database
                    .prepare(
                        "SELECT 1 FROM pragma_index_list('users') WHERE name = 'users_bootstrap_unique'",
                    )
                    .get(),
            );
            assert.ok(
                database
                    .prepare(
                        "SELECT 1 FROM pragma_index_list('push_subscriptions') WHERE name = 'push_subscriptions_endpoint_hash_unique'",
                    )
                    .get(),
            );
        } finally {
            database.close();
            rmSync(directory, { recursive: true, force: true });
        }
    });
}

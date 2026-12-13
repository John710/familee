/**
 * Familee - the container entry point.
 *
 * Guarantees the app starts "out of the box":
 *  - if BETTER_AUTH_SECRET is not set, generates it and stores it in the data
 *    directory (the parent of MEDIA_ROOT; the media volume covers it, so the
 *    secret survives restarts);
 *  - applies the SQL migrations (idempotent; SKIP_MIGRATIONS=1 skips the step,
 *    for a second instance that must not touch the schema);
 *  - starts the server.
 *
 * Run: node scripts/entrypoint.mjs
 */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parsePositiveInteger } from "../src/lib/env-parsers.mjs";

// Validate before generating secrets, migrating a database or starting Next's standalone server.
process.env.PORT = String(parsePositiveInteger(process.env.PORT, 3000, "PORT", 65535));

const mediaRoot = process.env.MEDIA_ROOT || "/data/media";
const dataDir = process.env.DATA_DIR
    ? path.resolve(process.cwd(), process.env.DATA_DIR)
    : path.dirname(path.resolve(process.cwd(), mediaRoot));
fs.mkdirSync(dataDir, { recursive: true });

function ensureSecret(name, fileName, generate) {
    const existing = process.env[name]?.trim();
    if (existing) return;
    const secretFile = path.join(dataDir, fileName);
    if (fs.existsSync(secretFile)) {
        process.env[name] = fs.readFileSync(secretFile, "utf8").trim();
        console.log(`[entrypoint] ${name} read from ${secretFile}`);
        return;
    }
    const value = generate();
    fs.writeFileSync(secretFile, value, { mode: 0o600 });
    process.env[name] = value;
    console.log(`[entrypoint] ${name} generated and saved to ${secretFile}`);
}

ensureSecret("BETTER_AUTH_SECRET", ".better-auth-secret", () => randomBytes(32).toString("base64"));

if (process.env.SKIP_MIGRATIONS !== "1") {
    const migrate = spawnSync(process.execPath, [path.join(process.cwd(), "db/migrate.mjs")], {
        stdio: "inherit",
        env: process.env,
    });
    if (migrate.status !== 0) {
        process.exit(migrate.status ?? 1);
    }
}

const server = spawn(process.execPath, [path.join(process.cwd(), "server.js")], {
    stdio: "inherit",
    env: process.env,
});
for (const signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, () => server.kill(signal));
}
server.on("exit", (code, signal) => process.exit(code ?? (signal === "SIGTERM" ? 143 : 1)));

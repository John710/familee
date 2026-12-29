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

import { randomBytes } from "node:crypto";
import path from "node:path";
import { parsePositiveInteger } from "../src/lib/env-parsers.mjs";
import {
    ensurePersistedSecret,
    loadSecretFiles,
    requireWritableDatabase,
    requireWritableDirectory,
} from "./runtime-env.mjs";
import { startApplication } from "./runtime-start.mjs";

loadSecretFiles([
    "AUTH_SMTP_URL",
    "DATABASE_URL",
    "BETTER_AUTH_SECRET",
    "APP_ENCRYPTION_KEY",
    "OIDC_CLIENT_SECRET",
]);

// Validate before generating secrets, migrating a database or starting Next's standalone server.
process.env.PORT = String(parsePositiveInteger(process.env.PORT, 3000, "PORT", 65535));

const mediaRoot = process.env.MEDIA_ROOT || "/data/media";
const dataDir = process.env.DATA_DIR
    ? path.resolve(process.cwd(), process.env.DATA_DIR)
    : path.dirname(path.resolve(process.cwd(), mediaRoot));
requireWritableDirectory(dataDir);
requireWritableDirectory(path.resolve(mediaRoot));
const databaseUrl = process.env.DATABASE_URL ?? "file:./data/familee.db";
if (!/^(postgres|postgresql|mysql):\/\//.test(databaseUrl)) {
    const databaseFile = path.resolve(databaseUrl.replace(/^file:/, ""));
    requireWritableDirectory(path.dirname(databaseFile));
    requireWritableDatabase(databaseFile);
}

ensurePersistedSecret("BETTER_AUTH_SECRET", ".better-auth-secret", dataDir, () =>
    randomBytes(32).toString("base64"),
);

ensurePersistedSecret("APP_ENCRYPTION_KEY", ".encryption-key", dataDir, () =>
    randomBytes(32).toString("base64"),
);

startApplication(path.join(process.cwd(), "db/migrate.mjs"), process.env.SKIP_MIGRATIONS === "1");

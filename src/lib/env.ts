/**
 * Familee - the environment, read and validated once at startup
 *
 * The one place that knows the variable names: server modules read settings from here instead
 * of reaching for process.env themselves, and a malformed value fails the boot with the
 * variable's name (never its value). Defaults mirror what the call sites used before this
 * module existed, so behavior does not change; the missing-value message of the database
 * connection is kept verbatim. The unit-test loader (tests/loader.mjs) provides dummies,
 * as in HomeHub. MEDIA_ROOT and MEDIA_MAX_UPLOAD_MB stay live reads (getters below): their
 * consumers and tests set them at runtime, per call.
 *
 * Exceptions, deliberately outside: i18n/routing.ts reads FAMILEE_LOCALES and lib/app-version.ts
 * FAMILEE_VERSION (build-time values handed over by next.config.ts and also read on the client),
 * lib/age.ts reads APP_TIME_ZONE/TZ per call (a pure module, also reachable from client-adjacent
 * code), db/migrate.mjs reads DATABASE_URL itself (a standalone script that runs without the
 * app loader), and i18n/request.ts keeps its NODE_ENV check (it is loaded on every request
 * path, including tooling that has no database configured).
 */

import { z } from "zod";
import {
    oidcConfigured,
    optionalHttpUrl,
    optionalTrimmed,
    parsePositiveInteger,
} from "./env-parsers.mjs";

const envSchema = z.object({
    /**
     * The database to use, by URL scheme (src/db/dialect.ts): unset or `file:` is SQLite
     * (the zero-config default), `postgres://…` PostgreSQL, `mysql://…` MySQL/MariaDB.
     */
    AUTH_SMTP_URL: z
        .string()
        .url()
        .regex(/^smtps?:\/\//)
        .or(z.literal(""))
        .optional(),
    AUTH_SMTP_FROM: z.string().optional(),
    DATABASE_URL: z.string().default("file:./data/familee.db"),
    BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is not set (see .env.example)"),
    // Preserve raw existing key bytes; the crypto adapter validates the base64 encoding.
    APP_ENCRYPTION_KEY: z.string().optional(),
    ALLOW_PRIVATE_NETWORKS: z
        .enum(["true", "false"])
        .default("false")
        .transform((value) => value === "true"),
    ALLOWED_HOSTS: z.string().default(""),
    BETTER_AUTH_URL: z
        .string()
        .optional()
        .transform((value) => optionalHttpUrl(value, "BETTER_AUTH_URL")),
    /** Additional browser origins allowed to call the mutating API (comma-separated), on top of BETTER_AUTH_URL. */
    TRUSTED_ORIGINS: z.string().default(""),
    TRUSTED_PROXIES: z.string().default(""),
    /** OIDC sign-in (genericOAuth): the whole trio must be set together, or none. */
    OIDC_ISSUER: z
        .string()
        .optional()
        .transform((value) => optionalHttpUrl(value, "OIDC_ISSUER")),
    OIDC_CLIENT_ID: z.string().optional().transform(optionalTrimmed),
    OIDC_CLIENT_SECRET: z.string().optional().transform(optionalTrimmed),
    OIDC_PROVIDER_NAME: z.string().optional().transform(optionalTrimmed),
    APP_TIME_ZONE: z.string().optional(),
    TZ: z.string().optional(),
    DATABASE_POOL_MAX: z
        .string()
        .optional()
        .transform((value) => parsePositiveInteger(value, 10, "DATABASE_POOL_MAX")),
    MEDIA_ROOT: z.string().default("/data/media"),
    MEDIA_MAX_UPLOAD_MB: z
        .string()
        .optional()
        .transform((value) => parsePositiveInteger(value, 25, "MEDIA_MAX_UPLOAD_MB")),
    MAP_TILE_URL: z.string().optional(),
    MAP_ATTRIBUTION: z.string().optional(),
    FAMILEE_HOST: z.string().optional(),
    NODE_ENV: z.string().default("development"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    // Only the first problem is reported, and never a value: configuration errors must not
    // leak secrets into logs.
    const issue = parsed.error.issues[0];
    throw new Error(
        `[env] Invalid environment variable: ${issue?.path.join(".")} — ${issue?.message}`,
    );
}

export const env = parsed.data;

/** OIDC is on only when the whole trio is set; a partial set is a misconfiguration. */
/** Whether the identity provider sign-in is configured. */
export const oidcEnabled = oidcConfigured(env);

/** The provider name shown on the OIDC button. */
export const oidcProviderName = env.OIDC_PROVIDER_NAME ?? "OIDC";

// Live reads, WITHOUT the startup freeze above: mediaRoot() and uploadLimit() are called per
// request and their tests set these variables between calls, so a frozen startup value would
// silently ignore a changed environment. Same defaults and parsing as the schema entries.
Object.defineProperties(env, {
    MEDIA_ROOT: {
        enumerable: true,
        get: () => process.env.MEDIA_ROOT ?? "/data/media",
    },
    MEDIA_MAX_UPLOAD_MB: {
        enumerable: true,
        get: () => parsePositiveInteger(process.env.MEDIA_MAX_UPLOAD_MB, 25, "MEDIA_MAX_UPLOAD_MB"),
    },
});

export const allowedHosts = env.ALLOWED_HOSTS.split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

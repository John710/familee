import { sql } from "drizzle-orm";
import {
    boolean,
    datetime,
    index,
    int,
    mysqlTable,
    text,
    unique,
    uniqueIndex,
    varchar,
} from "drizzle-orm/mysql-core";
/**
 * Familee - users and access
 *
 * Mirrors the "USERS AND ACCESS" block of db/migrations/0000_init.sql:
 * users, sessions, accounts, verifications.
 *
 * The table and column names are dictated by better-auth (see src/lib/auth.ts:
 * modelName pluralises the names, fields turns them into snake_case).
 * id is text here rather than uuid: better-auth generates it.
 */

import { appRoleEnum } from "./enums";

export const users = mysqlTable(
    "users",
    {
        id: varchar("id", { length: 191 }).primaryKey(),
        name: text("name").notNull().default(""),
        email: varchar("email", { length: 191 }).notNull(),
        emailVerified: boolean("email_verified").notNull().default(false),
        image: text("image"),

        /** The login name of the username plugin (lower case, unique); optional. */
        username: varchar("username", { length: 191 }),
        /** The name as the person typed it. */
        displayUsername: text("display_username"),

        /** The global role. Rights on a given tree live in tree_members. */
        role: appRoleEnum("role").notNull().default("viewer"),

        /** The interface language: the key of a messages/<locale>.json file. */
        locale: text("locale").notNull().default("ru"),

        /** The two-factor plugin's switch on the user row (see lib/auth.ts). */
        twoFactorEnabled: boolean("two_factor_enabled").default(false),

        /** Per-type notification switches as JSON (see lib/notify-types.ts); null = all on. */
        vapidPublicKey: text("vapid_public_key"),
        vapidPrivateKey: text("vapid_private_key"),
        vapidSubject: text("vapid_subject"),
        shoutrrrUrl: text("shoutrrr_url"),
        notificationPrefs: text("notification_prefs"),

        /** The one-time "initial-admin" marker: the unique index admits a single first administrator ever (the HomeHub pattern). */
        bootstrapKey: varchar("bootstrap_key", { length: 64 }),

        banned: boolean("banned").notNull().default(false),
        banReason: text("ban_reason"),
        banExpires: datetime("ban_expires", { mode: "date" }),

        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("users_email_key").on(t.email),
        uniqueIndex("users_username_key").on(t.username),
        uniqueIndex("users_bootstrap_unique").on(t.bootstrapKey),
    ],
);

export const sessions = mysqlTable(
    "sessions",
    {
        id: varchar("id", { length: 191 }).primaryKey(),
        token: varchar("token", { length: 191 }).notNull(),
        userId: varchar("user_id", { length: 191 })
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("sessions_token_key").on(t.token),
        index("sessions_user_id_idx").on(t.userId),
        index("sessions_expires_at_idx").on(t.expiresAt),
    ],
);

export const accounts = mysqlTable(
    "accounts",
    {
        id: varchar("id", { length: 191 }).primaryKey(),
        accountId: varchar("account_id", { length: 191 }).notNull(),
        providerId: varchar("provider_id", { length: 191 }).notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: datetime("access_token_expires_at", { mode: "date" }),
        refreshTokenExpiresAt: datetime("refresh_token_expires_at", { mode: "date" }),
        scope: text("scope"),

        /**
         * The password hash for sign-in: better-auth's default scrypt. Never sent to the client.
         */
        password: text("password"),

        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("accounts_provider_account_key").on(t.providerId, t.accountId),
        index("accounts_user_id_idx").on(t.userId),
    ],
);

export const verifications = mysqlTable(
    "verifications",
    {
        id: varchar("id", { length: 191 }).primaryKey(),
        identifier: varchar("identifier", { length: 191 }).notNull(),
        value: text("value").notNull(),
        expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/**
 * The two-factor plugin's table (model: twoFactor, pluralised by the adapter
 * to twoFactors): the TOTP secret and the backup codes of one user. Created
 * by migration 0021.
 */
export const twoFactors = mysqlTable(
    "two_factor",
    {
        id: varchar("id", { length: 191 }).primaryKey(),
        secret: varchar("secret", { length: 191 }).notNull(),
        backupCodes: text("backup_codes").notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        verified: boolean("verified").default(true),
        failedVerificationCount: int("failed_verification_count").default(0),
        lockedUntil: datetime("locked_until", { mode: "date" }),
    },
    (t) => [index("twoFactor_secret_idx").on(t.secret), index("twoFactor_userId_idx").on(t.userId)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Verification = typeof verifications.$inferSelect;
export type NewVerification = typeof verifications.$inferInsert;
export type TwoFactor = typeof twoFactors.$inferSelect;
export type NewTwoFactor = typeof twoFactors.$inferInsert;

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
    check,
    datetime,
    mysqlTable,
    text,
    unique,
    uniqueIndex,
    varchar,
} from "drizzle-orm/mysql-core";
/**
 * Familee - trees (projects) and the migration log
 *
 * Mirrors the "Log of applied migrations" and "TREES" blocks of
 * db/migrations/0000_init.sql.
 *
 * One installation keeps several independent trees: the father's line, the
 * mother's line, a friend's tree. tree_id is present in almost every table,
 * and the composite foreign keys forbid linking persons of different trees.
 *
 * tree_members lives in ./members so that this file does not depend on persons.
 */

import { users } from "./auth";

/**
 * The log of applied migrations. It is written by hand as the last statement
 * of every file in db/migrations - drizzle-kit does not maintain it.
 */
export const schemaMigrations = mysqlTable("schema_migrations", {
    version: varchar("version", { length: 191 }).primaryKey(),
    appliedAt: datetime("applied_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const trees = mysqlTable(
    "trees",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),

        /** Part of the URL: /ru/tree/<slug>. */
        slug: varchar("slug", { length: 191 }).notNull(),
        title: text("title").notNull(),
        description: text("description"),

        /** The logo: a data URL of a 256 x 256 WebP image; null when the tree has none. */
        logoData: text("logo_data"),

        /** The default language of the tree when the user has none of their own. */
        defaultLocale: text("default_locale").notNull().default("ru"),

        /**
         * The secret of the calendar feed (/api/calendar/<token>): a calendar app on a phone has no
         * session. Replacing the value retires the old address.
         */
        calendarToken: varchar("calendar_token", { length: 64 })
            .notNull()
            .$defaultFn(() => randomUUID()),

        createdBy: varchar("created_by", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("trees_slug_key").on(t.slug),
        uniqueIndex("trees_calendar_token_key").on(t.calendarToken),
        check("trees_slug_format", sql`${t.slug} ~ '^[a-z0-9][a-z0-9-]{0,62}$'`),
    ],
);

export type SchemaMigration = typeof schemaMigrations.$inferSelect;
export type NewSchemaMigration = typeof schemaMigrations.$inferInsert;
export type Tree = typeof trees.$inferSelect;
export type NewTree = typeof trees.$inferInsert;

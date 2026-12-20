import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
    type AnySQLiteColumn,
    check,
    index,
    integer,
    real,
    sqliteTable,
    text,
} from "drizzle-orm/sqlite-core";
/**
 * Familee - places
 *
 * Mirrors the "PLACES" block of db/migrations/0000_init.sql.
 *
 * Places form a hierarchy: Russia -> Tula Oblast -> Tula -> a street.
 * full_name ("Tula, Tula Oblast, Russia") is a cache recomputed by the
 * trg_places_before_write / trg_places_after_write triggers from
 * 0001_functions.sql, so there is no need to write it by hand.
 */

import { placeKindEnum } from "./enums";
import { trees } from "./trees";

export const places = sqliteTable(
    "places",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: text("tree_id")
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),

        /** A self-reference: the type annotation is explicit, or TS recurses. */
        parentId: text("parent_id").references((): AnySQLiteColumn => places.id, {
            onDelete: "set null",
        }),

        name: text("name").notNull(),
        kind: placeKindEnum("kind").notNull().default("other"),

        /** The full name with the hierarchy. Written by the trigger, not the app. */
        fullName: text("full_name"),

        latitude: real("latitude"),
        longitude: real("longitude"),

        /** Historical names: Saint Petersburg / Petrograd / Leningrad. */
        formerNames: text("former_names", { mode: "json" })
            .$type<string[]>()
            .notNull()
            .default(sql`'[]'`),

        notes: text("notes"),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        check("places_no_self_parent", sql`${t.parentId} is null or ${t.parentId} <> ${t.id}`),
        check("places_name_not_empty", sql`trim(${t.name}) <> ''`),
        check("places_lat_range", sql`${t.latitude} is null or ${t.latitude} between -90 and 90`),
        check(
            "places_lon_range",
            sql`${t.longitude} is null or ${t.longitude} between -180 and 180`,
        ),
        index("places_tree_id_idx").on(t.treeId),
        index("places_parent_id_idx").on(t.parentId),
        /** The search over the full name (migration 0018). */
    ],
);

export type Place = typeof places.$inferSelect;
export type NewPlace = typeof places.$inferInsert;

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
/**
 * Familee - notes
 *
 * Mirrors the "NOTES" block of db/migrations/0000_init.sql.
 *
 * A note is attached either to exactly one entity or to none at all - and
 * then it is a standalone record of the researcher (a search diary).
 */

import { users } from "./auth";

import { events } from "./events";
import { families } from "./families";
import { media } from "./media";
import { persons } from "./persons";
import { places } from "./places";
import { sources } from "./sources";
import { trees } from "./trees";

export const notes = sqliteTable(
    "notes",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: text("tree_id")
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        title: text("title"),
        body: text("body").notNull(),

        /** At most one target - notes_target_at_most_one. */
        personId: text("person_id").references(() => persons.id, {
            onDelete: "cascade",
        }),
        familyId: text("family_id").references(() => families.id, {
            onDelete: "cascade",
        }),
        eventId: text("event_id").references(() => events.id, {
            onDelete: "cascade",
        }),
        placeId: text("place_id").references(() => places.id, {
            onDelete: "cascade",
        }),
        sourceId: text("source_id").references(() => sources.id, {
            onDelete: "cascade",
        }),
        mediaId: text("media_id").references(() => media.id, {
            onDelete: "cascade",
        }),

        createdBy: text("created_by").references(() => users.id, {
            onDelete: "set null",
        }),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        check("notes_body_not_empty", sql`trim(${t.body}) <> ''`),
        check(
            "notes_target_at_most_one",
            sql`(${t.personId} is not null)::int + (${t.familyId} is not null)::int + (${t.eventId} is not null)::int + (${t.placeId} is not null)::int + (${t.sourceId} is not null)::int + (${t.mediaId} is not null)::int <= 1`,
        ),
        index("notes_tree_idx").on(t.treeId, t.createdAt),
        index("notes_person_idx").on(t.personId),
        /**
         * The other targets, for the merges and the cascades of a delete (migration 0019). Partial:
         * a note has one target at most, so each column is mostly empty.
         */
        index("notes_family_idx").on(t.familyId).where(sql`family_id is not null`),
        index("notes_event_idx").on(t.eventId).where(sql`event_id is not null`),
        index("notes_place_idx").on(t.placeId).where(sql`place_id is not null`),
        index("notes_source_idx").on(t.sourceId).where(sql`source_id is not null`),
        index("notes_media_idx").on(t.mediaId).where(sql`media_id is not null`),
        /** The search over the title and the text (migration 0018). */
    ],
);

export type Note = typeof notes.$inferSelect;
export type NewNote = typeof notes.$inferInsert;

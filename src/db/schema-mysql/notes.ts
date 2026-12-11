import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, datetime, index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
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

export const notes = mysqlTable(
    "notes",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        title: text("title"),
        body: text("body").notNull(),

        /** At most one target - notes_target_at_most_one. */
        personId: varchar("person_id", { length: 64 }).references(() => persons.id, {
            onDelete: "cascade",
        }),
        familyId: varchar("family_id", { length: 64 }).references(() => families.id, {
            onDelete: "cascade",
        }),
        eventId: varchar("event_id", { length: 64 }).references(() => events.id, {
            onDelete: "cascade",
        }),
        placeId: varchar("place_id", { length: 64 }).references(() => places.id, {
            onDelete: "cascade",
        }),
        sourceId: varchar("source_id", { length: 64 }).references(() => sources.id, {
            onDelete: "cascade",
        }),
        mediaId: varchar("media_id", { length: 64 }).references(() => media.id, {
            onDelete: "cascade",
        }),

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
        index("notes_family_idx").on(t.familyId),
        index("notes_event_idx").on(t.eventId),
        index("notes_place_idx").on(t.placeId),
        index("notes_source_idx").on(t.sourceId),
        index("notes_media_idx").on(t.mediaId),
        /** The search over the title and the text (migration 0018). */
    ],
);

export type Note = typeof notes.$inferSelect;
export type NewNote = typeof notes.$inferInsert;

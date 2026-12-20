import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
/**
 * Familee - sources and citations
 *
 * Mirrors the "SOURCES AND CITATIONS" block of db/migrations/0000_init.sql:
 * repositories, sources, citations.
 *
 * repositories is where a document is kept (an archive, a library, a home
 * folder), sources is the document itself, citations is the reference to a
 * source for one particular fact. One tree for all three: for citations the
 * single-tree rule is checked by the trg_citations_check trigger from
 * 0001_functions.sql, because a composite foreign key is impossible here.
 */

import { events } from "./events";
import { families } from "./families";
import { persons } from "./persons";
import { trees } from "./trees";

export const repositories = sqliteTable(
    "repositories",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: text("tree_id")
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        address: text("address"),
        website: text("website"),
        notes: text("notes"),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [index("repositories_tree_idx").on(t.treeId)],
);

export const sources = sqliteTable(
    "sources",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: text("tree_id")
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        repositoryId: text("repository_id").references(() => repositories.id, {
            onDelete: "set null",
        }),
        title: text("title").notNull(),
        author: text("author"),
        publication: text("publication"),

        /** The archival call number: fond / inventory / file. */
        callNumber: text("call_number"),

        textExcerpt: text("text_excerpt"),
        url: text("url"),
        gedcomXref: text("gedcom_xref"),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        unique("sources_gedcom_xref_key").on(t.treeId, t.gedcomXref),
        index("sources_tree_idx").on(t.treeId),
        /** The search over the title and the author (migration 0018). */
    ],
);

export const citations = sqliteTable(
    "citations",
    {
        id: text("id")
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        sourceId: text("source_id")
            .notNull()
            .references(() => sources.id, { onDelete: "cascade" }),

        /** Exactly one of the three is filled - citations_target_xor. */
        personId: text("person_id").references(() => persons.id, {
            onDelete: "cascade",
        }),
        familyId: text("family_id").references(() => families.id, {
            onDelete: "cascade",
        }),
        eventId: text("event_id").references(() => events.id, {
            onDelete: "cascade",
        }),

        page: text("page"),

        /** GEDCOM QUAY: 0 is questionable, 3 is reliable. */
        quality: integer("quality").notNull().default(2),

        dateOriginal: text("date_original"),
        textExcerpt: text("text_excerpt"),
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (t) => [
        check(
            "citations_target_xor",
            sql`(${t.personId} is not null)::int + (${t.familyId} is not null)::int + (${t.eventId} is not null)::int = 1`,
        ),
        check("citations_quality_range", sql`${t.quality} between 0 and 3`),
        index("citations_source_idx").on(t.sourceId),
        index("citations_person_idx").on(t.personId),
        index("citations_event_idx").on(t.eventId),
        /** The merges and the cascade of a deleted union read it (migration 0019). */
        index("citations_family_idx").on(t.familyId).where(sql`family_id is not null`),
    ],
);

export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type Citation = typeof citations.$inferSelect;
export type NewCitation = typeof citations.$inferInsert;

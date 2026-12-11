import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
    check,
    datetime,
    index,
    mysqlTable,
    smallint,
    text,
    unique,
    varchar,
} from "drizzle-orm/mysql-core";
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

export const repositories = mysqlTable(
    "repositories",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        address: text("address"),
        website: text("website"),
        notes: text("notes"),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [index("repositories_tree_idx").on(t.treeId)],
);

export const sources = mysqlTable(
    "sources",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        repositoryId: varchar("repository_id", { length: 64 }).references(() => repositories.id, {
            onDelete: "set null",
        }),
        title: text("title").notNull(),
        author: text("author"),
        publication: text("publication"),

        /** The archival call number: fond / inventory / file. */
        callNumber: text("call_number"),

        textExcerpt: text("text_excerpt"),
        url: text("url"),
        gedcomXref: varchar("gedcom_xref", { length: 191 }),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("sources_gedcom_xref_key").on(t.treeId, t.gedcomXref),
        index("sources_tree_idx").on(t.treeId),
        /** The search over the title and the author (migration 0018). */
    ],
);

export const citations = mysqlTable(
    "citations",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        sourceId: varchar("source_id", { length: 64 })
            .notNull()
            .references(() => sources.id, { onDelete: "cascade" }),

        /** Exactly one of the three is filled - citations_target_xor. */
        personId: varchar("person_id", { length: 64 }).references(() => persons.id, {
            onDelete: "cascade",
        }),
        familyId: varchar("family_id", { length: 64 }).references(() => families.id, {
            onDelete: "cascade",
        }),
        eventId: varchar("event_id", { length: 64 }).references(() => events.id, {
            onDelete: "cascade",
        }),

        page: text("page"),

        /** GEDCOM QUAY: 0 is questionable, 3 is reliable. */
        quality: smallint("quality").notNull().default(2),

        dateOriginal: text("date_original"),
        textExcerpt: text("text_excerpt"),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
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
        index("citations_family_idx").on(t.familyId),
    ],
);

export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type Citation = typeof citations.$inferSelect;
export type NewCitation = typeof citations.$inferInsert;

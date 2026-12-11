import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
    bigint,
    boolean,
    char,
    check,
    date,
    datetime,
    decimal,
    foreignKey,
    index,
    int,
    json,
    mysqlTable,
    text,
    unique,
    uniqueIndex,
    varchar,
} from "drizzle-orm/mysql-core";
/**
 * Familee - media files
 *
 * Mirrors the "MEDIA" block of db/migrations/0000_init.sql:
 * media, media_variants, media_links.
 *
 * The files sit in a volume on the server; the database holds metadata only.
 * storage_key: <tree_id>/<ab>/<cd>/<digest>-<variant>.webp. The digest is random per attempt,
 * not the content checksum, so a lost upload race cannot overwrite another's files.
 *
 * media_variants are the sizes sharp generates on upload.
 * media_links attach a file to an entity; crop_* gives the frame area as
 * fractions from 0 to 1, which turns a single group photograph into a
 * portrait for everybody on it.
 */

import { users } from "./auth";
import {
    datePrecisionEnum,
    dateQualifierEnum,
    mediaKindEnum,
    mediaRoleEnum,
    mediaVariantEnum,
} from "./enums";
import { events } from "./events";
import { families } from "./families";
import { persons } from "./persons";
import { places } from "./places";
import { sources } from "./sources";
import { trees } from "./trees";

export const media = mysqlTable(
    "media",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        kind: mediaKindEnum("kind").notNull().default("photo"),

        storageKey: varchar("storage_key", { length: 191 }).notNull(),
        checksumSha256: char("checksum_sha256", { length: 64 }).notNull(),
        originalFilename: text("original_filename"),
        mimeType: text("mime_type").notNull(),
        byteSize: bigint("byte_size", { mode: "number" }).notNull(),
        width: int("width"),
        height: int("height"),

        title: text("title"),
        description: text("description"),
        placeId: varchar("place_id", { length: 64 }).references(() => places.id, {
            onDelete: "set null",
        }),

        /** When it was taken - a fuzzy date as well. */
        takenQualifier: dateQualifierEnum("taken_qualifier").notNull().default("exact"),
        takenPrecision: datePrecisionEnum("taken_precision").notNull().default("day"),
        takenStart: date("taken_start", { mode: "string" }),
        takenEnd: date("taken_end", { mode: "string" }),
        takenOriginal: text("taken_original"),

        exif: json("exif").$type<Record<string, unknown>>(),

        uploadedBy: varchar("uploaded_by", { length: 191 }).references(() => users.id, {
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
        /** One and the same file cannot be uploaded to a tree twice. */
        unique("media_checksum_key").on(t.treeId, t.checksumSha256),
        unique("media_storage_key_key").on(t.storageKey),
        check("media_byte_size_positive", sql`${t.byteSize} > 0`),
        check("media_checksum_format", sql`${t.checksumSha256} ~ '^[0-9a-f]{64}$'`),
        check(
            "media_dimensions_positive",
            sql`(${t.width} is null or ${t.width} > 0) and (${t.height} is null or ${t.height} > 0)`,
        ),
        check(
            "media_taken_order",
            sql`${t.takenStart} is null or ${t.takenEnd} is null or ${t.takenStart} <= ${t.takenEnd}`,
        ),
        index("media_tree_idx").on(t.treeId, t.createdAt),
        index("media_place_idx").on(t.placeId),
        // The trigram index over the file name is Postgres-only; the search ranks in TypeScript.
        /** The composite key the tags of media_people point at (migration 0014). */
        unique("media_tree_id_id_key").on(t.treeId, t.id),
    ],
);

export const mediaVariants = mysqlTable(
    "media_variants",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        mediaId: varchar("media_id", { length: 64 })
            .notNull()
            .references(() => media.id, { onDelete: "cascade" }),
        variant: mediaVariantEnum("variant").notNull(),

        /** 'avif', 'webp', 'jpeg'. */
        format: varchar("format", { length: 191 }).notNull(),

        storageKey: text("storage_key").notNull(),
        width: int("width").notNull(),
        height: int("height").notNull(),
        byteSize: bigint("byte_size", { mode: "number" }).notNull(),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        unique("media_variants_key").on(t.mediaId, t.variant, t.format),
        unique("media_variants_storage_key_key").on(t.storageKey),
        check(
            "media_variants_positive",
            sql`${t.width} > 0 and ${t.height} > 0 and ${t.byteSize} > 0`,
        ),
    ],
);

export const mediaLinks = mysqlTable(
    "media_links",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        mediaId: varchar("media_id", { length: 64 })
            .notNull()
            .references(() => media.id, { onDelete: "cascade" }),

        /** Exactly one of the five is filled - media_links_target_xor. */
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
        /** The foreign key is added apart: sources is created after media_links. */
        sourceId: varchar("source_id", { length: 64 }),

        role: mediaRoleEnum("role").notNull().default("gallery"),

        /** The photo shown on the card in the tree. */
        isPrimary: boolean("is_primary").notNull().default(false),

        /** Frame fractions 0..1: decimal(6,5) read as number, precision is enough. */
        cropX: decimal("crop_x", { precision: 6, scale: 5, mode: "number" }),
        cropY: decimal("crop_y", { precision: 6, scale: 5, mode: "number" }),
        cropW: decimal("crop_w", { precision: 6, scale: 5, mode: "number" }),
        cropH: decimal("crop_h", { precision: 6, scale: 5, mode: "number" }),

        caption: text("caption"),
        sortOrder: int("sort_order").notNull().default(0),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: datetime("updated_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        foreignKey({
            columns: [t.sourceId],
            foreignColumns: [sources.id],
            name: "media_links_source_fk",
        }).onDelete("cascade"),

        check(
            "media_links_target_xor",
            sql`(${t.personId} is not null)::int + (${t.familyId} is not null)::int + (${t.eventId} is not null)::int + (${t.placeId} is not null)::int + (${t.sourceId} is not null)::int = 1`,
        ),
        check(
            "media_links_crop_complete",
            sql`(${t.cropX} is null and ${t.cropY} is null and ${t.cropW} is null and ${t.cropH} is null) or (${t.cropX} is not null and ${t.cropY} is not null and ${t.cropW} is not null and ${t.cropH} is not null)`,
        ),
        check(
            "media_links_crop_range",
            sql`${t.cropX} is null or (${t.cropX} >= 0 and ${t.cropY} >= 0 and ${t.cropW} > 0 and ${t.cropH} > 0 and ${t.cropX} + ${t.cropW} <= 1 and ${t.cropY} + ${t.cropH} <= 1)`,
        ),

        index("media_links_media_idx").on(t.mediaId),
        index("media_links_person_idx").on(t.personId, t.sortOrder),
        index("media_links_family_idx").on(t.familyId),
        index("media_links_event_idx").on(t.eventId),
        /** The merges and the cascades of a deleted place or source read them (migration 0019). */
        index("media_links_place_idx").on(t.placeId),
        index("media_links_source_idx").on(t.sourceId),
        /** The search over the captions (migration 0018). */

        /** One main photo per person and one link of a file to a person. */
        uniqueIndex("media_links_person_primary_key").on(t.personId),
        uniqueIndex("media_links_media_person_key").on(t.mediaId, t.personId),
        /** One link of a file to an event (migration 0016). */
        uniqueIndex("media_links_media_event_key").on(t.mediaId, t.eventId),
    ],
);

/**
 * The people who are in a photograph (migration 0014). An album link says whose photograph it is;
 * a tag says who is on it, and a photograph may have both without the two being the same person.
 */
export const mediaPeople = mysqlTable(
    "media_people",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),
        mediaId: varchar("media_id", { length: 64 }).notNull(),
        personId: varchar("person_id", { length: 64 }).notNull(),

        createdBy: varchar("created_by", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        /**
         * The identifiers never cross trees. The SQL leaves the two keys unnamed, so the names are
         * the ones Postgres chooses.
         */
        foreignKey({
            name: "media_people_tree_id_media_id_fkey",
            columns: [t.treeId, t.mediaId],
            foreignColumns: [media.treeId, media.id],
        }).onDelete("cascade"),
        foreignKey({
            name: "media_people_tree_id_person_id_fkey",
            columns: [t.treeId, t.personId],
            foreignColumns: [persons.treeId, persons.id],
        }).onDelete("cascade"),

        uniqueIndex("media_people_media_person_key").on(t.mediaId, t.personId),
        index("media_people_person_idx").on(t.personId),
    ],
);

export type Media = typeof media.$inferSelect;
export type NewMedia = typeof media.$inferInsert;
export type MediaVariantRow = typeof mediaVariants.$inferSelect;
export type NewMediaVariantRow = typeof mediaVariants.$inferInsert;
export type MediaLink = typeof mediaLinks.$inferSelect;
export type NewMediaLink = typeof mediaLinks.$inferInsert;
export type MediaPerson = typeof mediaPeople.$inferSelect;
export type NewMediaPerson = typeof mediaPeople.$inferInsert;

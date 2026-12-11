/**
 * Familee - views (SQLite copy)
 *
 * Mirrors schema-pg/views.ts: parent_child and person_cards, created by the baseline
 * migration (db/migrations-sqlite) and declared with .existing() so the schema describes
 * them for typed queries. The SQL text itself lives in the migration, per dialect.
 */

import { integer, real, sqliteView, text } from "drizzle-orm/sqlite-core";

import {
    childRelationEnum,
    datePrecisionEnum,
    dateQualifierEnum,
    partnerRoleEnum,
    privacyLevelEnum,
    sexEnum,
} from "./enums";

/**
 * Parent -> child edges unfolded from the unions: a ready-made input for
 * laying the tree out on the client. effective_relation takes account of
 * relation_by_partner - a child is born to the mother, adopted by the father.
 */
export const parentChild = sqliteView("parent_child", {
    treeId: text("tree_id").notNull(),
    parentId: text("parent_id").notNull(),
    childId: text("child_id").notNull(),
    familyId: text("family_id").notNull(),
    parentRole: partnerRoleEnum("parent_role").notNull(),
    relation: childRelationEnum("relation").notNull(),
    effectiveRelation: childRelationEnum("effective_relation").notNull(),
    birthOrder: integer("birth_order"),
}).existing();

/**
 * The data of a card in the tree: name, life years, places, portrait and variants.
 * Assembled from persons, person_names, the primary birth/death events, places,
 * media_links and media_variants - one query instead of six.
 */
export const personCards = sqliteView("person_cards", {
    personId: text("person_id").notNull(),
    treeId: text("tree_id").notNull(),
    sex: sexEnum("sex").notNull(),
    privacy: privacyLevelEnum("privacy").notNull(),
    headline: text("headline"),
    sortOrder: integer("sort_order"),
    gedcomXref: text("gedcom_xref"),

    /** person_names.display of the primary name: "Surname Given Patronymic". */
    fullName: text("full_name"),
    surname: text("surname"),
    given: text("given"),
    patronymic: text("patronymic"),
    nickname: text("nickname"),
    surnameAtBirth: text("surname_at_birth"),

    birthEventId: text("birth_event_id"),
    birthDate: text("birth_date"),
    birthDateEnd: text("birth_date_end"),
    birthQualifier: dateQualifierEnum("birth_qualifier"),
    birthPrecision: datePrecisionEnum("birth_precision"),
    birthOriginal: text("birth_original"),
    birthYear: integer("birth_year"),
    birthPlace: text("birth_place"),

    deathEventId: text("death_event_id"),
    deathDate: text("death_date"),
    deathDateEnd: text("death_date_end"),
    deathQualifier: dateQualifierEnum("death_qualifier"),
    deathPrecision: datePrecisionEnum("death_precision"),
    deathOriginal: text("death_original"),
    deathYear: integer("death_year"),
    deathPlace: text("death_place"),

    /**
     * The derived living flag: the explicit value of the person, otherwise
     * living unless a death event with a date exists.
     */
    isLiving: integer("is_living", { mode: "boolean" }),

    portraitMediaId: text("portrait_media_id"),
    portraitStorageKey: text("portrait_storage_key"),
    portraitWidth: integer("portrait_width"),
    portraitHeight: integer("portrait_height"),
    cropX: real("crop_x"),
    cropY: real("crop_y"),
    cropW: real("crop_w"),
    cropH: real("crop_h"),

    /** {"thumb.webp": "<storage_key>", "medium.webp": "..."} */
    portraitVariants: text("portrait_variants", { mode: "json" }).$type<Record<string, string>>(),

    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}).existing();

export type ParentChildEdge = typeof parentChild.$inferSelect;
export type PersonCard = typeof personCards.$inferSelect;

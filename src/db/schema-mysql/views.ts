/**
 * Familee - views (MySQL copy)
 *
 * Mirrors schema-pg/views.ts: parent_child and person_cards, created by the baseline
 * migration (db/migrations-mysql) and declared with .existing() so the schema describes
 * them for typed queries. The SQL text itself lives in the migration, per dialect.
 */

import {
    boolean,
    date,
    datetime,
    decimal,
    int,
    json,
    mysqlView,
    smallint,
    text,
    varchar,
} from "drizzle-orm/mysql-core";

import {
    childRelationEnum,
    datePrecisionEnum,
    dateQualifierEnum,
    partnerRoleEnum,
    privacyLevelEnum,
    sexEnum,
} from "./enums";

const id = (name: string) => varchar(name, { length: 64 });

/**
 * Parent -> child edges unfolded from the unions: a ready-made input for
 * laying the tree out on the client. effective_relation takes account of
 * relation_by_partner - a child is born to the mother, adopted by the father.
 */
export const parentChild = mysqlView("parent_child", {
    treeId: id("tree_id").notNull(),
    parentId: id("parent_id").notNull(),
    childId: id("child_id").notNull(),
    familyId: id("family_id").notNull(),
    parentRole: partnerRoleEnum("parent_role").notNull(),
    relation: childRelationEnum("relation").notNull(),
    effectiveRelation: childRelationEnum("effective_relation").notNull(),
    birthOrder: smallint("birth_order"),
}).existing();

/**
 * The data of a card in the tree: name, life years, places, portrait and variants.
 * Assembled from persons, person_names, the primary birth/death events, places,
 * media_links and media_variants - one query instead of six.
 */
export const personCards = mysqlView("person_cards", {
    personId: id("person_id").notNull(),
    treeId: id("tree_id").notNull(),
    sex: sexEnum("sex").notNull(),
    privacy: privacyLevelEnum("privacy").notNull(),
    headline: text("headline"),
    sortOrder: int("sort_order"),
    gedcomXref: text("gedcom_xref"),

    /** person_names.display of the primary name: "Surname Given Patronymic". */
    fullName: text("full_name"),
    surname: text("surname"),
    given: text("given"),
    patronymic: text("patronymic"),
    nickname: text("nickname"),
    surnameAtBirth: text("surname_at_birth"),

    birthEventId: id("birth_event_id"),
    birthDate: date("birth_date", { mode: "string" }),
    birthDateEnd: date("birth_date_end", { mode: "string" }),
    birthQualifier: dateQualifierEnum("birth_qualifier"),
    birthPrecision: datePrecisionEnum("birth_precision"),
    birthOriginal: text("birth_original"),
    birthYear: int("birth_year"),
    birthPlace: text("birth_place"),

    deathEventId: id("death_event_id"),
    deathDate: date("death_date", { mode: "string" }),
    deathDateEnd: date("death_date_end", { mode: "string" }),
    deathQualifier: dateQualifierEnum("death_qualifier"),
    deathPrecision: datePrecisionEnum("death_precision"),
    deathOriginal: text("death_original"),
    deathYear: int("death_year"),
    deathPlace: text("death_place"),

    /**
     * The derived living flag: the explicit value of the person, otherwise
     * living unless a death event with a date exists.
     */
    isLiving: boolean("is_living"),

    portraitMediaId: id("portrait_media_id"),
    portraitStorageKey: text("portrait_storage_key"),
    portraitWidth: int("portrait_width"),
    portraitHeight: int("portrait_height"),
    cropX: decimal("crop_x", { precision: 6, scale: 5, mode: "number" }),
    cropY: decimal("crop_y", { precision: 6, scale: 5, mode: "number" }),
    cropW: decimal("crop_w", { precision: 6, scale: 5, mode: "number" }),
    cropH: decimal("crop_h", { precision: 6, scale: 5, mode: "number" }),

    /** {"thumb.webp": "<storage_key>", "medium.webp": "..."} */
    portraitVariants: json("portrait_variants").$type<Record<string, string>>(),

    updatedAt: datetime("updated_at", { mode: "date" }).notNull(),
}).existing();

export type ParentChildEdge = typeof parentChild.$inferSelect;
export type PersonCard = typeof personCards.$inferSelect;

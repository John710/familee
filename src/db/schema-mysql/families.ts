import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
    check,
    datetime,
    foreignKey,
    index,
    json,
    mysqlTable,
    primaryKey,
    smallint,
    text,
    unique,
    varchar,
} from "drizzle-orm/mysql-core";
/**
 * Familee - unions and parentage
 *
 * Mirrors the "UNIONS (families) AND PARENTAGE" block of 0000_init.sql:
 * families, family_partners, family_children.
 *
 * Parentage is described through a union rather than mother/father fields on a
 * person. Remarriages, same-sex couples, adopted children and single parents
 * all fit without hacks - and GEDCOM is built the same way (INDI + FAM).
 *
 * The composite foreign keys (tree_id, id) guarantee that a partner, a child
 * and a union all belong to one and the same tree.
 */

import { users } from "./auth";
import {
    type ChildRelation,
    childRelationEnum,
    familyStatusEnum,
    familyTypeEnum,
    partnerRoleEnum,
} from "./enums";
import { persons } from "./persons";
import { trees } from "./trees";

export const families = mysqlTable(
    "families",
    {
        id: varchar("id", { length: 64 })
            .primaryKey()
            .$defaultFn(() => randomUUID()),
        treeId: varchar("tree_id", { length: 64 })
            .notNull()
            .references(() => trees.id, { onDelete: "cascade" }),

        type: familyTypeEnum("type").notNull().default("marriage"),
        status: familyStatusEnum("status").notNull().default("unknown"),
        notes: text("notes"),
        gedcomXref: varchar("gedcom_xref", { length: 191 }),

        createdBy: varchar("created_by", { length: 191 }).references(() => users.id, {
            onDelete: "set null",
        }),
        updatedBy: varchar("updated_by", { length: 191 }).references(() => users.id, {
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
        unique("families_tree_id_id_key").on(t.treeId, t.id),
        unique("families_gedcom_xref_key").on(t.treeId, t.gedcomXref),
        index("families_tree_id_idx").on(t.treeId),
    ],
);

/**
 * The partners of a union. Usually two, but one is allowed: the second parent
 * is unknown. The cycle "a person is both a partner and a child of one union"
 * is cut off by familee.family_partners_check() from 0001_functions.sql.
 */
export const familyPartners = mysqlTable(
    "family_partners",
    {
        treeId: varchar("tree_id", { length: 64 }).notNull(),
        familyId: varchar("family_id", { length: 64 }).notNull(),
        personId: varchar("person_id", { length: 64 }).notNull(),
        role: partnerRoleEnum("role").notNull().default("unknown"),
        sortOrder: smallint("sort_order").notNull().default(0),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        primaryKey({
            name: "family_partners_pkey",
            columns: [t.familyId, t.personId],
        }),
        foreignKey({
            columns: [t.treeId, t.familyId],
            foreignColumns: [families.treeId, families.id],
            name: "family_partners_family_fk",
        }).onDelete("cascade"),
        foreignKey({
            columns: [t.treeId, t.personId],
            foreignColumns: [persons.treeId, persons.id],
            name: "family_partners_person_fk",
        }).onDelete("cascade"),
        index("family_partners_person_idx").on(t.personId),
        index("family_partners_tree_idx").on(t.treeId),
    ],
);

/**
 * The children of a union. relation_by_partner is needed when the relation
 * differs per parent: a child born to the mother and adopted by the father.
 * The format is {"<person_id of the partner>": "adopted"}.
 */
export const familyChildren = mysqlTable(
    "family_children",
    {
        treeId: varchar("tree_id", { length: 64 }).notNull(),
        familyId: varchar("family_id", { length: 64 }).notNull(),
        personId: varchar("person_id", { length: 64 }).notNull(),
        relation: childRelationEnum("relation").notNull().default("biological"),

        relationByPartner: json("relation_by_partner")
            .$type<Record<string, ChildRelation>>()
            .notNull()
            .default({}),

        birthOrder: smallint("birth_order"),
        notes: text("notes"),
        createdAt: datetime("created_at", { mode: "date" })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (t) => [
        primaryKey({
            name: "family_children_pkey",
            columns: [t.familyId, t.personId],
        }),
        foreignKey({
            columns: [t.treeId, t.familyId],
            foreignColumns: [families.treeId, families.id],
            name: "family_children_family_fk",
        }).onDelete("cascade"),
        foreignKey({
            columns: [t.treeId, t.personId],
            foreignColumns: [persons.treeId, persons.id],
            name: "family_children_person_fk",
        }).onDelete("cascade"),
        check(
            "family_children_relation_by_partner_object",
            sql`jsonb_typeof(${t.relationByPartner}) = 'object'`,
        ),
        /**
         * Added in 0001_functions.sql: it checks that the keys are uuids and
         * the values are child_relation labels. The function is IMMUTABLE,
         * otherwise it could not be called in a CHECK.
         */
        check(
            "family_children_relation_by_partner_valid",
            sql`familee.is_child_relation_map(${t.relationByPartner})`,
        ),
        index("family_children_person_idx").on(t.personId),
        index("family_children_tree_idx").on(t.treeId),
    ],
);

export type Family = typeof families.$inferSelect;
export type NewFamily = typeof families.$inferInsert;
export type FamilyPartner = typeof familyPartners.$inferSelect;
export type NewFamilyPartner = typeof familyPartners.$inferInsert;
export type FamilyChild = typeof familyChildren.$inferSelect;
export type NewFamilyChild = typeof familyChildren.$inferInsert;

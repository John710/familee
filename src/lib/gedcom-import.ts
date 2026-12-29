/**
 * Familee - writing a GEDCOM import into a tree
 *
 * Takes the plan from src/lib/gedcom-plan.ts and writes it row by row: the
 * persons with their primary names and life events, the unions with their partners,
 * children and marriage dates. XREFs belong to an import, so the same original
 * identifiers can occur in two independent files.
 * A person of the file who is clearly somebody already in the tree (sameForImport in
 * src/lib/duplicates.ts) is joined to that record instead of being created again.
 */

import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";

import { db, schema } from "@/db";
import { insertReturning } from "@/db/helpers";
import { writeAudit } from "@/lib/audit";
import { pedigreeErrorKey } from "@/lib/db-errors";
import { DbLockBusyError, withDbLock } from "@/lib/db-lock";
import { cardToDuplicate, type DuplicatePerson, importJoins, yearOf } from "@/lib/duplicates";
import { type DateWords, type ParsedDate, parseFuzzyDate } from "@/lib/fuzzy-date";
import type { ImportPlan, PlannedPerson } from "@/lib/gedcom-plan";
import { listPersonCards } from "@/lib/people";
import { refreshTreePlaces } from "@/lib/places-tree";

export type ImportResult =
    | {
          ok: true;
          persons: number;
          unions: number;
          children: number;
          events: number;
          /** The people of the file who were joined to a person already in the tree. */
          joined: number;
      }
    | { ok: false; error: string; message?: string };

type ImportInput = {
    treeId: string;
    userId: string;
    plan: ImportPlan;
    words: DateWords;
};

function importFingerprint(plan: ImportPlan) {
    return createHash("sha256")
        .update(JSON.stringify([plan.persons, plan.unions]))
        .digest("hex");
}

export async function alreadyImported(treeId: string, plan: ImportPlan) {
    return importedFingerprint(treeId, importFingerprint(plan));
}

async function importedFingerprint(treeId: string, fingerprint: string) {
    const [existing] = await db
        .select({ id: schema.auditLog.id })
        .from(schema.auditLog)
        .where(
            and(
                eq(schema.auditLog.treeId, treeId),
                eq(schema.auditLog.action, "import"),
                eq(schema.auditLog.entityType, "gedcom"),
                eq(schema.auditLog.entityId, fingerprint),
            ),
        )
        .limit(1);
    return Boolean(existing);
}

export async function importIntoTree(input: ImportInput): Promise<ImportResult> {
    if (input.plan.refusals.length > 0) return { ok: false, error: "gedcom.refused" };
    const fingerprint = importFingerprint(input.plan);
    try {
        return await withDbLock(`gedcom-import:${input.treeId}`, async () => {
            if (await importedFingerprint(input.treeId, fingerprint))
                return { ok: false, error: "gedcom.alreadyImported" };
            return writeImport(input, fingerprint);
        });
    } catch (error) {
        if (error instanceof DbLockBusyError) return { ok: false, error: "gedcom.importBusy" };
        throw error;
    }
}

async function writeImport(
    { treeId, userId, plan, words }: ImportInput,
    fingerprint: string,
): Promise<ImportResult> {
    const { joins } = await joinsFor(treeId, plan);
    const personXrefs = new Map(
        plan.persons.map((person, index) => [person.xref, `@I${fingerprint}${index + 1}@`]),
    );

    const sexOf = new Map(plan.persons.map((p) => [p.xref, p.sex]));
    let events = 0;
    let children = 0;
    let joined = 0;

    try {
        {
            const personIdOf = new Map<string, string>();

            for (const person of plan.persons) {
                // Somebody of the tree is this person: the file brings the unions to him and his
                // identifier joins the map, so nothing is created twice. What the file knows and
                // the record lacks is added; nothing the record already says is overwritten.
                const existingId = joins.get(person.xref);
                if (existingId) {
                    personIdOf.set(person.xref, existingId);
                    const xref = personXrefs.get(person.xref);
                    if (xref)
                        await db
                            .insert(schema.personXrefs)
                            .values({ treeId, personId: existingId, xref });
                    events += await fillJoined(treeId, existingId, userId, person, words);
                    joined += 1;
                    continue;
                }

                const created = await insertReturning(
                    schema.persons,
                    {
                        treeId,
                        sex: person.sex,
                        notes: person.notes === "" ? null : person.notes,
                        gedcomXref: personXrefs.get(person.xref),
                        createdBy: userId,
                        updatedBy: userId,
                    },
                    schema.persons.id,
                );
                if (!created) throw new Error("insert into persons returned no row");
                personIdOf.set(person.xref, created.id);

                await db.insert(schema.personNames).values({
                    personId: created.id,
                    type: "birth",
                    isPrimary: true,
                    surname: person.surname || null,
                    given: person.given || null,
                    patronymic: person.patronymic || null,
                    suffix: person.suffix || null,
                });

                events += await lifeEvent(treeId, created.id, "birth", person.birth, words);
                events += await lifeEvent(treeId, created.id, "death", person.death, words);
            }

            for (const [index, union] of plan.unions.entries()) {
                const partners = union.partners.filter((ref) => personIdOf.has(ref));
                const kids = union.children.filter((ref) => personIdOf.has(ref));
                if (partners.length === 0 && kids.length === 0) continue;

                const marriage = union.marriage ? parseFuzzyDate(union.marriage, words) : null;
                const marriageValue = marriage?.ok ? marriage.value : null;

                const family = await insertReturning(
                    schema.families,
                    {
                        treeId,
                        type: marriageValue || partners.length === 2 ? "marriage" : "unknown",
                        gedcomXref: `@F${fingerprint}${index + 1}@`,
                        createdBy: userId,
                        updatedBy: userId,
                    },
                    schema.families.id,
                );
                if (!family) throw new Error("insert into families returned no row");

                for (const [index, ref] of partners.entries()) {
                    await db.insert(schema.familyPartners).values({
                        treeId,
                        familyId: family.id,
                        personId: personIdOf.get(ref) ?? "",
                        role: partnerRole(sexOf.get(ref) ?? "unknown"),
                        sortOrder: index,
                    });
                }

                for (const ref of kids) {
                    await db.insert(schema.familyChildren).values({
                        treeId,
                        familyId: family.id,
                        personId: personIdOf.get(ref) ?? "",
                        relation: "biological",
                    });
                    children += 1;
                }

                if (marriageValue) {
                    await db.insert(schema.events).values({
                        ...dateFields(marriageValue),
                        treeId,
                        familyId: family.id,
                        typeCode: "marriage",
                        isPrimary: true,
                        createdBy: userId,
                        updatedBy: userId,
                    });
                    events += 1;
                }
            }
        }
    } catch (error) {
        return { ok: false, error: translate(error) };
    }

    // The import writes places in bulk; their denormalized paths are refreshed in one pass
    // (the triggers did this per row on Postgres).
    await refreshTreePlaces(treeId);

    await writeAudit({
        treeId,
        userId,
        action: "import",
        entityType: "gedcom",
        entityId: fingerprint,
    });

    return {
        ok: true,
        persons: plan.persons.length - joined,
        unions: plan.unions.length,
        children,
        events,
        joined,
    };
}

/**
 * Which people of the file the import joins to people of the tree (file xref -> person id), and
 * the names of those tree people for the preview. The tree is read as it is now, so the preview
 * and the import a moment later agree unless somebody edits the tree in between.
 */
export async function joinsFor(
    treeId: string,
    plan: ImportPlan,
): Promise<{ joins: Map<string, string>; names: Map<string, string> }> {
    const cards = await listPersonCards(treeId);
    return {
        joins: importJoins(plan.persons.map(planDuplicate), cards.map(cardToDuplicate)),
        names: new Map(cards.map((card) => [card.personId, card.fullName ?? ""])),
    };
}

/**
 * Adds to a joined person what the file knows and the record lacks: the birth or the death when
 * the record has none (the record's own events are never replaced, the join already required the
 * same year of birth), and the notes of the file appended to the record's notes unless they are
 * already in them. Returns the number of events written.
 */
async function fillJoined(
    treeId: string,
    personId: string,
    userId: string,
    person: PlannedPerson,
    words: DateWords,
): Promise<number> {
    const present = await db
        .select({ typeCode: schema.events.typeCode })
        .from(schema.events)
        .where(
            and(
                eq(schema.events.treeId, treeId),
                eq(schema.events.personId, personId),
                eq(schema.events.isPrimary, true),
                inArray(schema.events.typeCode, ["birth", "death"]),
            ),
        );
    const has = new Set(present.map((row) => row.typeCode));

    let added = 0;
    if (!has.has("birth")) {
        added += await lifeEvent(treeId, personId, "birth", person.birth, words);
    }
    if (!has.has("death")) {
        added += await lifeEvent(treeId, personId, "death", person.death, words);
    }

    const notes = person.notes.trim();
    if (notes !== "") {
        const [row] = await db
            .select({ notes: schema.persons.notes })
            .from(schema.persons)
            .where(and(eq(schema.persons.treeId, treeId), eq(schema.persons.id, personId)));
        const current = row?.notes?.trim() ?? "";
        if (!current.includes(notes)) {
            await db
                .update(schema.persons)
                .set({
                    notes: current === "" ? notes : `${current}\n\n${notes}`,
                    updatedBy: userId,
                    updatedAt: new Date(),
                })
                .where(and(eq(schema.persons.treeId, treeId), eq(schema.persons.id, personId)));
        }
    }
    return added;
}

/** A person of the file in the shape the duplicate search reads. */
export function planDuplicate(person: PlannedPerson): DuplicatePerson {
    const fullName = [person.surname, person.given, person.patronymic]
        .filter((part) => part !== "")
        .join(" ");
    return {
        personId: person.xref,
        fullName,
        surname: person.surname,
        given: person.given,
        patronymic: person.patronymic,
        birthYear: yearOf(person.birth),
        deathYear: yearOf(person.death),
    };
}

async function lifeEvent(
    treeId: string,
    personId: string,
    typeCode: "birth" | "death",
    input: string,
    words: DateWords,
): Promise<number> {
    if (input.trim() === "") return 0;
    const parsed = parseFuzzyDate(input, words);
    if (!parsed.ok || !parsed.value) return 0;
    await db.insert(schema.events).values({
        ...dateFields(parsed.value),
        treeId,
        personId,
        typeCode,
        isPrimary: true,
    });
    return 1;
}

function dateFields(value: ParsedDate) {
    return {
        dateQualifier: value.qualifier,
        datePrecision: value.precision,
        dateStart: value.dateStart,
        dateEnd: value.dateEnd,
        dateOriginal: value.original,
    };
}

function partnerRole(sex: string): "husband" | "wife" | "partner" | "unknown" {
    if (sex === "male") return "husband";
    if (sex === "female") return "wife";
    return "unknown";
}

function translate(error: unknown): string {
    const key = pedigreeErrorKey(error);
    return key === "errors.cycle" || key === "errors.duplicatePartner" ? key : "errors.generic";
}

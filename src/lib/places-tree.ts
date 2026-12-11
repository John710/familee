/**
 * Familee - the denormalized place path (places.full_name), maintained in TypeScript.
 *
 * full_name is the place's name with its ancestors: "Tula, Tula Oblast, Russia". On
 * Postgres the triggers of migration 0001 recompute it; SQLite and MySQL have no such
 * triggers, so the application keeps it current itself: savePlace and the merges call
 * `refreshPlaceSubtree` after a write, and the GEDCOM import refreshes the tree's roots.
 * The formula matches the old trigger exactly: btrim(name), then ", " plus the parent's
 * full name when it is not blank.
 */

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";

/** The full name of one place from its own name and its parent's full name. */
export function computeFullName(name: string, parentFullName: string | null): string {
    const trimmed = name.trim();
    const parent = parentFullName?.trim() ?? "";
    return parent === "" ? trimmed : `${trimmed}, ${parent}`;
}

/** Recomputes full_name for a place and all of its descendants (bounded depth, like the trigger). */
export async function refreshPlaceSubtree(rootId: string): Promise<void> {
    const [root] = await db
        .select({ parentId: schema.places.parentId })
        .from(schema.places)
        .where(eq(schema.places.id, rootId))
        .limit(1);
    if (!root) return;

    let rootFullName: string | null = null;
    if (root.parentId) {
        const [parent] = await db
            .select({ fullName: schema.places.fullName })
            .from(schema.places)
            .where(eq(schema.places.id, root.parentId))
            .limit(1);
        rootFullName = parent?.fullName ?? null;
    }

    // Breadth-first down the subtree, carrying each parent's fresh full name.
    let frontier: { id: string; parentFullName: string | null }[] = [
        { id: rootId, parentFullName: rootFullName },
    ];
    for (let depth = 0; depth < 32 && frontier.length > 0; depth++) {
        const next: { id: string; parentFullName: string | null }[] = [];
        for (const node of frontier) {
            const [row] = await db
                .select({ name: schema.places.name, fullName: schema.places.fullName })
                .from(schema.places)
                .where(eq(schema.places.id, node.id))
                .limit(1);
            if (!row) continue;
            const fullName = computeFullName(row.name, node.parentFullName);
            if (row.fullName !== fullName) {
                await db
                    .update(schema.places)
                    .set({ fullName })
                    .where(eq(schema.places.id, node.id));
            }
            const children = await db
                .select({ id: schema.places.id })
                .from(schema.places)
                .where(eq(schema.places.parentId, node.id));
            for (const child of children) next.push({ id: child.id, parentFullName: fullName });
        }
        frontier = next;
    }
}

/** Refreshes every root of a tree (after a bulk import). */
export async function refreshTreePlaces(treeId: string): Promise<void> {
    const roots = await db
        .select({ id: schema.places.id })
        .from(schema.places)
        .where(eq(schema.places.treeId, treeId));
    for (const root of roots) {
        await refreshPlaceSubtree(root.id);
    }
}

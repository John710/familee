/**
 * Familee - moving a person to the trash, taking him back, or removing him for good
 *
 * Deleting a tree is for its owner only. Moving a person to the trash and taking him out again are
 * like any other change of the tree: editors and above. Removing him for good is heavier - the
 * photograph files go with the rows - so it stays with the owner and the administrators. Called
 * from the route handlers under src/app/api/trees/[slug].
 *
 * Files are always removed after the rows have gone: a failure then leaves the rows pointing at
 * files that are still there, and the function can be run again.
 */

import { writeAudit } from "@/lib/audit";
import {
    deleteTreeData,
    purgePersonData,
    restorePersonData,
    trashPersonData,
} from "@/lib/deletion";
import { removeMediaFiles, removeTreeFiles } from "@/lib/media-storage";
import { atLeast, type MemberRole } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export type RemovalResult = { ok: true } | { ok: false; error: string; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Deletes a tree with everything in it. The owner must type the tree's address to confirm. */
export async function deleteTree(input: {
    slug: string;
    confirmSlug: string;
}): Promise<RemovalResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };
    const access = await getTreeAccess(input.slug, user.id);
    if (access?.role !== "owner") return { ok: false, error: "auth.noPermission" };
    if (input.confirmSlug !== input.slug) return { ok: false, error: "tree.delete.slugMismatch" };

    // The rows first, the files after: a deletion that fails leaves the files where the rows
    // point, and the function can simply be run again. The other way round, a failed delete would
    // leave a tree whose photographs are already gone.
    //
    // The tree id is left out of the log row on purpose: tree_id cascades with the tree, so a row
    // that named it would disappear in the same statement. The id stays in entity_id.
    await writeAudit({
        treeId: null,
        userId: user.id,
        action: "delete",
        entityType: "tree",
        entityId: access.treeId,
        changes: {
            slug: { from: access.slug, to: null },
            title: { from: access.title, to: null },
        },
    });

    await deleteTreeData(access.treeId);
    await removeTreeFiles(access.treeId);
    return { ok: true };
}

/**
 * Moves a person to the trash. Only the mark changes: the names, the events, the notes, the
 * photographs and the unions stay, and the tree simply stops showing him.
 */
export async function deletePerson(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };
    const access = await getTreeAccess(input.slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "editor")) {
        return { ok: false, error: "auth.noPermission" };
    }
    if (!UUID.test(input.personId)) return { ok: false, error: "person.notFound" };

    const moved = await trashPersonData(access.treeId, input.personId, user.id);
    if (!moved) return { ok: false, error: "person.notFound" };

    await writeAudit({
        treeId: access.treeId,
        userId: user.id,
        action: "delete",
        entityType: "person",
        entityId: input.personId,
        changes: { trash: { from: false, to: true } },
    });
    return { ok: true };
}

/** Takes a person out of the trash. Everything he had was kept, so the tree shows him again. */
export async function restorePerson(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };
    const access = await getTreeAccess(input.slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "editor")) {
        return { ok: false, error: "auth.noPermission" };
    }
    if (!UUID.test(input.personId)) return { ok: false, error: "trash.notFound" };

    const restored = await restorePersonData(access.treeId, input.personId);
    if (!restored) return { ok: false, error: "trash.notFound" };

    await writeAudit({
        treeId: access.treeId,
        userId: user.id,
        action: "restore",
        entityType: "person",
        entityId: input.personId,
    });
    return { ok: true };
}

/**
 * Removes a person from the trash for good, with his events, notes, citations and the photographs
 * that belonged to nobody else. The owner and the administrators only.
 */
export async function purgePerson(input: {
    slug: string;
    personId: string;
}): Promise<RemovalResult> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "auth.needSignIn" };
    const access = await getTreeAccess(input.slug, user.id);
    if (!access || !atLeast(access.role as MemberRole, "admin")) {
        return { ok: false, error: "auth.noPermission" };
    }
    if (!UUID.test(input.personId)) return { ok: false, error: "trash.notFound" };

    // The keys are collected inside the transaction; the files go after the rows are gone.
    const keys = await purgePersonData(access.treeId, input.personId);
    if (keys === null) return { ok: false, error: "trash.notFound" };
    if (keys.length > 0) await removeMediaFiles(keys);

    await writeAudit({
        treeId: access.treeId,
        userId: user.id,
        action: "delete",
        entityType: "person",
        entityId: input.personId,
        changes: { purged: { from: false, to: true } },
    });
    return { ok: true };
}

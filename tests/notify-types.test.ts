/**
 * Familee - notification preferences: pure resolution rules and the mapping from
 * audit entries to notification types.
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
    isNotificationEnabled,
    notificationTypeFor,
    parseNotificationPrefs,
    resolveNotificationPrefs,
} from "@/lib/notify-types";

test("parseNotificationPrefs defaults everything on for unreadable storage", () => {
    assert.deepEqual(parseNotificationPrefs(null), {});
    assert.deepEqual(parseNotificationPrefs(""), {});
    assert.deepEqual(parseNotificationPrefs("not json"), {});
    assert.deepEqual(parseNotificationPrefs("[1,2]"), {});
});

test("parseNotificationPrefs keeps boolean switches only", () => {
    assert.deepEqual(parseNotificationPrefs('{"person_created":false,"x":1}'), {
        person_created: false,
    });
});

test("absent means on, explicit false means off, unknown types always pass", () => {
    assert.equal(isNotificationEnabled({}, "person_created"), true);
    assert.equal(isNotificationEnabled({ person_created: false }, "person_created"), false);
    assert.equal(isNotificationEnabled({ whatever: false }, "whatever"), true);
});

test("resolveNotificationPrefs covers every known type", () => {
    const resolved = resolveNotificationPrefs({ photo_added: false });
    assert.equal(resolved.photo_added, false);
    assert.equal(resolved.person_created, true);
    assert.equal(resolved.gedcom_imported, true);
});

test("notificationTypeFor maps audit entries to source types", () => {
    const base = { treeId: "t", userId: "u", entityId: "e" };
    assert.equal(
        notificationTypeFor({ ...base, action: "create", entityType: "person" }),
        "person_created",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "update", entityType: "person" }),
        "person_updated",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "delete", entityType: "person" }),
        "person_deleted",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "restore", entityType: "person" }),
        "person_restored",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "merge", entityType: "person" }),
        "person_merged",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "create", entityType: "person_photo" }),
        "photo_added",
    );
    assert.equal(notificationTypeFor({ ...base, action: "delete", entityType: "photo" }), null);
    assert.equal(
        notificationTypeFor({ ...base, action: "create", entityType: "tree_member" }),
        "member_joined",
    );
    assert.equal(
        notificationTypeFor({ ...base, action: "import", entityType: "gedcom" }),
        "gedcom_imported",
    );
    assert.equal(notificationTypeFor({ ...base, action: "update", entityType: "place" }), null);
});

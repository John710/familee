/**
 * Familee - notifications about tree activity, raised from the audit log.
 *
 * Every write that matters leaves an audit row (lib/audit.ts); after the insert, the audit
 * hook calls `notifyTreeActivity`, which maps the (action, entityType) pair to a source type
 * (lib/notify-types.ts) and writes one notification per other member of the tree — unless the
 * recipient switched that type off. The text is localized for the recipient (their profile
 * language) at creation time. Notification problems never break the write that caused them:
 * the hook swallows its own errors.
 */

import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { getTranslations } from "next-intl/server";

import { db, schema } from "@/db";
import type { Locale } from "@/i18n/routing";
import { sendPushToAll, sendShoutrrr } from "@/lib/delivery-senders";
import {
    type AuditEntryLike,
    notificationTypeFor,
    parseNotificationPrefs,
} from "@/lib/notify-types";

type AuditEntry = AuditEntryLike;

/** Where a notification leads (a locale-less path; the link adds the prefix). */
function notificationHref(type: string, slug: string, entityId: string | null): string {
    if (type === "person_deleted") return `/trees/${slug}/trash`;
    if (type.startsWith("person_")) {
        return entityId ? `/trees/${slug}/persons/${entityId}` : `/trees/${slug}/persons`;
    }
    if (type === "photo_added") return `/trees/${slug}/gallery`;
    if (type === "member_joined") return `/trees/${slug}/members`;
    if (type === "gedcom_imported") return `/trees/${slug}/import`;
    return `/trees/${slug}`;
}

/** Raises the notifications of one audit entry, for every other member of its tree. */
export async function notifyTreeActivity(entry: AuditEntry): Promise<void> {
    const type = notificationTypeFor(entry);
    if (!type || !entry.treeId) return;

    const [tree] = await db
        .select({ slug: schema.trees.slug, title: schema.trees.title })
        .from(schema.trees)
        .where(eq(schema.trees.id, entry.treeId))
        .limit(1);
    if (!tree) return;

    const [actor] = entry.userId
        ? await db
              .select({ name: schema.users.name, email: schema.users.email })
              .from(schema.users)
              .where(eq(schema.users.id, entry.userId))
              .limit(1)
        : [];
    const actorName = actor?.name?.trim() || actor?.email || "";

    const members = await db
        .select({
            userId: schema.users.id,
            locale: schema.users.locale,
            prefs: schema.users.notificationPrefs,
            push: schema.users.vapidPublicKey,
            targets: schema.users.shoutrrrUrl,
        })
        .from(schema.treeMembers)
        .innerJoin(schema.users, eq(schema.users.id, schema.treeMembers.userId))
        .where(
            and(
                eq(schema.treeMembers.treeId, entry.treeId),
                entry.userId ? ne(schema.treeMembers.userId, entry.userId) : undefined,
            ),
        );

    const href = notificationHref(type, tree.slug, entry.entityId);
    for (const member of members) {
        if (parseNotificationPrefs(member.prefs)[type] === false) continue;
        const t = await getTranslations({ locale: member.locale as Locale });
        const title = t(`notifications.${type}` as "notifications.person_created", {
            actor: actorName,
        });
        await db.insert(schema.notifications).values({
            userId: member.userId,
            type,
            title,
            message: tree.title,
            data: {
                href,
                treeId: entry.treeId,
                entityType: entry.entityType,
                entityId: entry.entityId,
            },
        });
        // The standalone server sends external notifications without delaying the edit or bell.
        // Every delivery error is isolated from the write and its audit row.
        if (member.push) {
            void sendPushToAll(
                member.userId,
                JSON.stringify({
                    title,
                    body: tree.title,
                    tag: type,
                    data: { url: href },
                }),
            ).catch(() => undefined);
        }
        if (member.targets) {
            void sendShoutrrr(member.targets, { title, message: tree.title }).catch(
                () => undefined,
            );
        }
    }
}

export type NotificationListItem = {
    id: string;
    type: string;
    title: string;
    message: string;
    href: string;
    read: boolean;
    createdAt: Date;
};

/** The newest notifications of a user, newest first (the bell shows fifty). */
export async function listNotifications(
    userId: string,
    limit = 50,
): Promise<NotificationListItem[]> {
    const rows = await db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.userId, userId))
        .orderBy(desc(schema.notifications.createdAt))
        .limit(limit);
    return rows.map((row) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        message: row.message,
        href: hrefOf(row.data),
        read: row.readAt !== null,
        createdAt: row.createdAt,
    }));
}

/** The unread count for the bell badge. */
export async function unreadNotificationCount(userId: string): Promise<number> {
    const rows = await db
        .select({ id: schema.notifications.id })
        .from(schema.notifications)
        .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
    return rows.length;
}

/** Marks one notification (or all of the user's) as read. */
export async function markNotificationsRead(
    userId: string,
    notificationId: string | null,
): Promise<void> {
    const now = new Date();
    if (notificationId) {
        await db
            .update(schema.notifications)
            .set({ readAt: now })
            .where(
                and(
                    eq(schema.notifications.id, notificationId),
                    eq(schema.notifications.userId, userId),
                    isNull(schema.notifications.readAt),
                ),
            );
        return;
    }
    await db
        .update(schema.notifications)
        .set({ readAt: now })
        .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
}

function hrefOf(data: unknown): string {
    if (data !== null && typeof data === "object" && "href" in data) {
        const href = (data as { href?: unknown }).href;
        if (typeof href === "string" && href.startsWith("/")) return href;
    }
    return "/";
}

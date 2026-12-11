/**
 * Familee - the catalogue of notification sources the user can switch on and off.
 *
 * One entry per `type` a notification can carry: the profile renders a switch per entry
 * (grouped), the server drops a notification whose type the recipient turned off, and the
 * audit hook (lib/notify.ts) raises only these types. A type missing from the stored
 * preferences means "on" — sources added later must not stay silent until the user finds
 * the switch. Pure module: safe to import from client components.
 * (The suite pattern from HomeHub's lib/notify-types.ts.)
 */

export const NOTIFICATION_GROUPS = [
    { id: "people", labelKey: "profile.notifGroups.people" },
    { id: "photos", labelKey: "profile.notifGroups.photos" },
    { id: "members", labelKey: "profile.notifGroups.members" },
] as const;

export type NotificationGroupId = (typeof NOTIFICATION_GROUPS)[number]["id"];

export interface NotificationSourceDef {
    /** The `type` stored on the notification row (and the preferences key). */
    type: string;
    group: NotificationGroupId;
    /** Message key of the switch label in the profile. */
    labelKey: string;
    /** Message key of the one-line explanation under the label. */
    hintKey: string;
}

const source = (type: string, group: NotificationGroupId): NotificationSourceDef => ({
    type,
    group,
    labelKey: `profile.notifSources.${type}`,
    hintKey: `profile.notifHints.${type}`,
});

export const NOTIFICATION_SOURCES: NotificationSourceDef[] = [
    // People of the tree.
    source("person_created", "people"),
    source("person_updated", "people"),
    source("person_deleted", "people"),
    source("person_restored", "people"),
    source("person_merged", "people"),
    // Photographs.
    source("photo_added", "photos"),
    // The tree itself.
    source("member_joined", "members"),
    source("gedcom_imported", "members"),
];

const KNOWN_TYPES = new Set(NOTIFICATION_SOURCES.map((entry) => entry.type));

/** Whether `type` is one of the switchable sources. */
export function isNotificationType(type: string): boolean {
    return KNOWN_TYPES.has(type);
}

export type NotificationPrefs = Record<string, boolean>;

/** Parses the stored preferences JSON; anything unreadable means "everything on". */
export function parseNotificationPrefs(raw: string | null | undefined): NotificationPrefs {
    if (!raw) return {};
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
        const out: NotificationPrefs = {};
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
            if (typeof value === "boolean") out[key] = value;
        }
        return out;
    } catch {
        return {};
    }
}

/** Whether notifications of this type reach the user; unknown/absent means on. */
export function isNotificationEnabled(prefs: NotificationPrefs, type: string): boolean {
    if (!isNotificationType(type)) return true;
    return prefs[type] !== false;
}

/** The shape of an audit entry the notification mapping reads (lib/audit.ts writes them). */
export interface AuditEntryLike {
    treeId: string | null;
    userId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
}

/** The notification type of an audit entry, or null when the entry raises none. */
export function notificationTypeFor(entry: AuditEntryLike): string | null {
    const { action, entityType } = entry;
    if (entityType === "person") {
        if (action === "create") return "person_created";
        if (action === "update") return "person_updated";
        if (action === "delete") return "person_deleted";
        if (action === "restore") return "person_restored";
        if (action === "merge") return "person_merged";
        return null;
    }
    if (
        action === "create" &&
        (entityType === "person_photo" ||
            entityType === "photo" ||
            entityType === "media" ||
            entityType === "event_photo")
    ) {
        return "photo_added";
    }
    if (entityType === "tree_member" && action === "create") return "member_joined";
    if (entityType === "gedcom" && action === "import") return "gedcom_imported";
    return null;
}

/** The full switchboard for the profile UI: every known type, defaulting to on. */
export function resolveNotificationPrefs(prefs: NotificationPrefs): NotificationPrefs {
    const out: NotificationPrefs = {};
    for (const entry of NOTIFICATION_SOURCES) out[entry.type] = prefs[entry.type] !== false;
    return out;
}

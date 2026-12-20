/** Adapter for the application's notification catalogue and preferences endpoint. */

import { profileMutation, profileRequest } from "@/components/profile/profile-ui";
import {
    NOTIFICATION_GROUPS,
    NOTIFICATION_SOURCES,
    type NotificationPrefs,
} from "@/lib/notify-types";

const endpoint = "/api/profile/notification-prefs";

export async function loadNotificationPreferences(signal: AbortSignal) {
    const { prefs } = await profileRequest<{ prefs: NotificationPrefs }>(endpoint, { signal });
    return prefs;
}

export async function saveNotificationPreference(type: string, enabled: boolean) {
    await profileMutation(endpoint, "PATCH", { prefs: { [type]: enabled } });
}

export const notificationGroups = NOTIFICATION_GROUPS;
export const notificationSources: readonly {
    type: string;
    group: string;
    labelKey: string;
    hintKey: string;
    defaultEnabled?: boolean;
}[] = NOTIFICATION_SOURCES;

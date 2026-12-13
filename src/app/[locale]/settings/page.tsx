/** Account settings expose existing preferences and API-key controls behind the normal session guard. */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ApiKeysPanel } from "@/components/profile/api-keys-panel";
import { NotificationPrefsSection } from "@/components/profile/notification-prefs-section";
import { listApiKeys } from "@/lib/services/api-keys";
import { requireUser } from "@/lib/session";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    const user = await requireUser(locale, "/settings");
    const t = await getTranslations("shell");
    const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    const keys = await listApiKeys(user.id);
    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
            <div>
                <h1 className="font-serif text-2xl">{t("settings")}</h1>
                <p className="text-base-content/60 mt-1 text-sm">{t("settingsHint")}</p>
            </div>
            <NotificationPrefsSection />
            <ApiKeysPanel
                keys={keys.map((key) => ({
                    id: key.id,
                    name: key.name,
                    last4: key.last4,
                    createdOn: format.format(key.createdAt),
                    lastUsedOn: key.lastUsedAt ? format.format(key.lastUsedAt) : null,
                }))}
            />
        </div>
    );
}

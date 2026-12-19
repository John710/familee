/** Account settings behind the normal session guard. */
import { setRequestLocale } from "next-intl/server";
import { NotificationPrefsSection } from "@/components/profile/notification-prefs-section";
import { SettingsFrame } from "@/components/settings/settings-frame";
import { requireUser } from "@/lib/session";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    await requireUser(locale, "/settings");
    return <SettingsFrame delivery={<NotificationPrefsSection />} />;
}

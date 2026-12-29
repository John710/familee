"use client";

import { CalendarDays, Images, Network, Plus, UsersRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type MobileTab, MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { localizedPath } from "@/i18n/paths";

export function TreeMobileNav({ slug, canEdit }: { slug: string; canEdit: boolean }) {
    const locale = useLocale();
    const t = useTranslations();
    const pathname = usePathname();
    const root = `/trees/${encodeURIComponent(slug)}`;
    const tabs: MobileTab[] = [
        { id: "tree", label: t("mobileNav.tree"), icon: Network },
        { id: "persons", label: t("person.many"), icon: UsersRound },
        { id: "calendar", label: t("calendar.title"), icon: CalendarDays },
        { id: "gallery", label: t("mobileNav.gallery"), icon: Images },
    ].map((tab) => {
        const href = localizedPath(locale, `${root}/${tab.id}`);
        return { ...tab, href, active: pathname === href || pathname.startsWith(`${href}/`) };
    });
    if (canEdit) {
        tabs.splice(2, 0, {
            id: "add",
            href: localizedPath(locale, `${root}/persons#add-person`),
            label: t("common.add"),
            icon: Plus,
            primary: true,
        });
    }
    return <MobileTabBar label={t("shell.navigation")} tabs={tabs} />;
}

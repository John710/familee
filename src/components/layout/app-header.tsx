import { TreeDeciduous } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { HeaderAccount } from "@/components/layout/account-controls";
import { CommandPalette, CommandPaletteButton } from "@/components/layout/command-palette";
import { HeaderNotifications } from "@/components/layout/header-notifications";
import { SiteHeader } from "@/components/layout/site-header";
import { localeNames } from "@/i18n/locale-names";
import { localizedPath } from "@/i18n/paths";
import { birthdayItems } from "@/lib/birthday-items";
import { birthdaysForUser } from "@/lib/birthdays";
import { getCurrentUser } from "@/lib/session";
import { shellLabels } from "@/lib/shell-types";
export async function AppHeader() {
    const [t, locale, user] = await Promise.all([getTranslations(), getLocale(), getCurrentUser()]);
    const names = await localeNames();
    const birthdays = user ? await birthdayItems(await birthdaysForUser(user.id)) : [];
    return (
        <SiteHeader
            name={t("app.title")}
            homeHref={localizedPath(locale, "/")}
            icon={<TreeDeciduous className="size-5 shrink-0" aria-hidden />}
            links={user ? [{ href: localizedPath(locale, "/trees"), label: t("tree.many") }] : []}
            labels={shellLabels(await getTranslations("shell"))}
            search={user ? <CommandPaletteButton /> : null}
            bell={user ? <HeaderNotifications birthdays={birthdays} /> : null}
            account={
                user ? (
                    <HeaderAccount name={user.name || user.email} names={names} />
                ) : (
                    <a href={localizedPath(locale, "/sign-in")} className="btn btn-ghost btn-sm">
                        {t("auth.signIn")}
                    </a>
                )
            }
        >
            {user && <CommandPalette />}
        </SiteHeader>
    );
}

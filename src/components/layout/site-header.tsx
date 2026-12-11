/**
 * Familee - the top bar
 *
 * The name of the archive on the left, with the list of the trees beside it once the window is wide
 * enough for both. On the right, the search that opens the palette, the birthdays, the profile (its
 * menu holds the profile page, the language and the sign-out), then the theme switcher. A visitor
 * who is not signed in sees the sign-in link instead.
 */

import { TreeDeciduous } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BirthdayBell } from "@/components/layout/birthday-bell";
import { CommandPalette, CommandPaletteButton } from "@/components/layout/command-palette";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { localeNames } from "@/i18n/locale-names";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/session";

export async function SiteHeader() {
    const t = await getTranslations();
    const user = await getCurrentUser();
    const names = user ? await localeNames() : {};

    return (
        <header className="border-base-300 bg-base-100/85 sticky top-0 z-20 border-b backdrop-blur">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:gap-3">
                <Link
                    href="/"
                    className="group rounded-field flex min-w-0 items-center gap-2.5 px-1 py-1 font-serif text-lg leading-none font-semibold"
                >
                    <TreeDeciduous className="text-primary size-5 shrink-0 transition-transform group-hover:-rotate-6" />
                    <span className="truncate">{t("app.title")}</span>
                </Link>

                {user && (
                    // The list of the trees, beside the name once the window is wide enough for both.
                    <nav className="ml-2 hidden items-center gap-1 sm:flex">
                        <Link href="/trees" className="btn btn-ghost btn-sm">
                            {t("tree.many")}
                        </Link>
                    </nav>
                )}

                <div className="ml-auto flex shrink-0 items-center gap-1">
                    {user && <CommandPaletteButton />}
                    {user && <BirthdayBell />}
                    {user && <NotificationBell />}
                    {user ? (
                        <ProfileMenu title={user.name || user.email} localeLabels={names} />
                    ) : (
                        <Link href="/sign-in" className="btn btn-ghost btn-sm">
                            {t("auth.signIn")}
                        </Link>
                    )}
                    <ThemeToggle />
                </div>
            </div>

            {/* The window that opens on Ctrl+K, wherever the reader is. */}
            <CommandPalette />
        </header>
    );
}

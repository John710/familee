/**
 * Familee - the profile of the signed-in person
 *
 * The name, the user name and the picture on top; the devices the account is signed in on, each of
 * which can be signed out; the choice of which card in each tree is the person themselves; and, for
 * an administrator of the archive, the button that creates the demo tree. The page never shows a
 * session token: the device list carries only the id of the row.
 */

import { and, desc, eq, gt } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { type ApiKeyRow, ApiKeysPanel } from "@/components/profile/api-keys-panel";
import { DemoDataButton } from "@/components/profile/demo-data-button";
import { LinkedAccountSection } from "@/components/profile/linked-account";
import { NotificationPrefsSection } from "@/components/profile/notification-prefs-section";
import { ProfileForm } from "@/components/profile/profile-form";
import { SelfPersonSelect } from "@/components/profile/self-person-select";
import { SessionsList, type SignedInDevice } from "@/components/profile/sessions-list";
import { TwoFactorSection } from "@/components/profile/two-factor-section";
import { db, schema } from "@/db";
import { routing } from "@/i18n/routing";
import { auth } from "@/lib/auth";
import { oidcEnabled, oidcProviderName } from "@/lib/env";
import { linkedAccountInfo } from "@/lib/oidc-profile";
import { profileCover } from "@/lib/profile-cover";
import { listApiKeys } from "@/lib/services/api-keys";
import { requireUser } from "@/lib/session";
import { listPersonOptions } from "@/lib/unions";

/** The longest user agent shown; the rest is noise for the person reading the list. */
const DEVICE_LABEL_CHARS = 90;

type Params = { locale: string };

export default async function ProfilePage({ params }: { params: Promise<Params> }) {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);

    const user = await requireUser(locale, "/profile");
    const t = await getTranslations();
    const cover = await profileCover(user.id);
    const [me] = await db
        .select({ role: schema.users.role })
        .from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);

    const [account] = await db
        .select({ name: schema.users.name, username: schema.users.username })
        .from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);

    const [security] = await db
        .select({ twoFactorEnabled: schema.users.twoFactorEnabled })
        .from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);
    const linkedAccounts = await db
        .select({ id: schema.accounts.id, providerId: schema.accounts.providerId })
        .from(schema.accounts)
        .where(eq(schema.accounts.userId, user.id));
    const linked = linkedAccountInfo(linkedAccounts);

    // The token itself never leaves the server: the list carries only the row id.
    const current = await auth.api.getSession({ headers: await headers() });
    const rows = await db
        .select({
            id: schema.sessions.id,
            token: schema.sessions.token,
            userAgent: schema.sessions.userAgent,
            createdAt: schema.sessions.createdAt,
            updatedAt: schema.sessions.updatedAt,
        })
        .from(schema.sessions)
        .where(and(eq(schema.sessions.userId, user.id), gt(schema.sessions.expiresAt, new Date())))
        .orderBy(desc(schema.sessions.updatedAt));

    const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
    const devices: SignedInDevice[] = rows.map((row) => ({
        id: row.id,
        device: (row.userAgent ?? "").slice(0, DEVICE_LABEL_CHARS),
        startedOn: dateFormat.format(row.createdAt),
        activeOn: dateFormat.format(row.updatedAt),
        current: row.token === current?.session.token,
    }));

    const keyRows = await listApiKeys(user.id);
    const apiKeys: ApiKeyRow[] = keyRows.map((row) => ({
        id: row.id,
        name: row.name,
        last4: row.last4,
        createdOn: dateFormat.format(row.createdAt),
        lastUsedOn: row.lastUsedAt ? dateFormat.format(row.lastUsedAt) : null,
    }));

    const memberships = await db
        .select({
            treeId: schema.trees.id,
            slug: schema.trees.slug,
            title: schema.trees.title,
            selfPersonId: schema.treeMembers.selfPersonId,
        })
        .from(schema.treeMembers)
        .innerJoin(schema.trees, eq(schema.trees.id, schema.treeMembers.treeId))
        .where(eq(schema.treeMembers.userId, user.id))
        .orderBy(schema.trees.title);

    const sections = await Promise.all(
        memberships.map(async (membership) => ({
            slug: membership.slug,
            title: membership.title,
            selected: membership.selfPersonId,
            options: (await listPersonOptions(membership.treeId)).map((person) => ({
                personId: person.personId,
                name: person.name ?? "",
            })),
        })),
    );

    return (
        // Every panel carries min-w-0: the names inside them are cut with an ellipsis, and a panel
        // that asks for the width of its longest name would otherwise widen the whole page on a
        // telephone. See the same rule on the gallery and the members list.
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
            <section className="card card-border bg-base-100 min-w-0">
                <div className="card-body gap-4">
                    <h1 className="font-serif text-3xl font-semibold">{t("profile.title")}</h1>
                    <p className="text-base-content/60 text-sm">{user.email}</p>
                    {cover && (
                        <figure className="flex items-center gap-4">
                            {/* biome-ignore lint/performance/noImgElement: the picture comes from our own route, already sized as a medium variant */}
                            <img
                                src={cover.photoUrl}
                                alt={cover.personName}
                                className="rounded-box size-24 object-cover"
                            />
                            <figcaption className="flex min-w-0 flex-col text-sm">
                                <span className="truncate font-medium">{cover.personName}</span>
                                <a href={cover.href} className="link text-base-content/60">
                                    {cover.treeTitle}
                                </a>
                            </figcaption>
                        </figure>
                    )}
                    <ProfileForm name={account?.name ?? ""} username={account?.username ?? ""} />
                </div>
            </section>

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                <h2 className="text-lg font-semibold">{t("profile.sessionsTitle")}</h2>
                <p className="text-base-content/60 text-sm">{t("profile.sessionsHint")}</p>
                <SessionsList devices={devices} />
            </section>

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                <TwoFactorSection
                    enabled={security?.twoFactorEnabled ?? false}
                    hasPassword={linked.hasPassword}
                />
            </section>

            {oidcEnabled && (
                <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                    <LinkedAccountSection
                        providerName={oidcProviderName}
                        linkedAccountId={linked.oidcLinkedAccountId}
                        hasPassword={linked.hasPassword}
                    />
                </section>
            )}

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                <NotificationPrefsSection />
            </section>

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                <h2 className="text-lg font-semibold">{t("profile.apiKeys.title")}</h2>
                <p className="text-base-content/60 text-sm">{t("profile.apiKeys.hint")}</p>
                <ApiKeysPanel keys={apiKeys} />
            </section>

            <section className="flex min-w-0 flex-col gap-6">
                <h2 className="text-lg font-semibold">{t("profile.whoAmITitle")}</h2>
                <p className="text-base-content/60 text-sm">{t("profile.whoAmIHint")}</p>
                {sections.length === 0 ? (
                    <p className="text-base-content/60 text-sm">{t("home.noTrees")}</p>
                ) : (
                    sections.map((section) => (
                        <div key={section.slug} className="flex flex-col gap-2">
                            <span className="text-sm font-medium">{section.title}</span>
                            <SelfPersonSelect
                                slug={section.slug}
                                options={section.options}
                                selected={section.selected}
                            />
                        </div>
                    ))
                )}
            </section>
            {me?.role === "admin" && (
                <section className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                    <h2 className="text-lg font-semibold">{t("profile.demo.title")}</h2>
                    <p className="text-base-content/60 text-sm">{t("profile.demo.hint")}</p>
                    <DemoDataButton />
                </section>
            )}
        </div>
    );
}

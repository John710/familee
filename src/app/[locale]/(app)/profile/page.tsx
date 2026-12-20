import { eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoDataButton } from "@/components/profile/demo-data-button";
import { ProfilePage as SharedProfilePage } from "@/components/profile/profile-page";
import { ProfileSection } from "@/components/profile/profile-ui";
import { SelfPersonSelect } from "@/components/profile/self-person-select";
import { db, schema } from "@/db";
import { profileCover } from "@/lib/profile-cover";
import { requireUser } from "@/lib/session";
import { listPersonOptions } from "@/lib/unions";
export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    const user = await requireUser(locale, "/profile");
    const t = await getTranslations();
    const shared = await getTranslations("suiteProfile");
    const [me] = await db
        .select({ role: schema.users.role })
        .from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);
    const cover = await profileCover(user.id);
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
        <SharedProfilePage role={shared(me?.role === "admin" ? "roleAdmin" : "roleUser")}>
            <ProfileSection title={t("profile.whoAmITitle")} hint={t("profile.whoAmIHint")}>
                {cover && (
                    <figure className="flex items-center gap-4">
                        {/* biome-ignore lint/performance/noImgElement: same-origin person thumbnail */}
                        <img
                            src={cover.photoUrl}
                            alt={cover.personName}
                            className="size-24 rounded-box object-cover"
                        />
                        <figcaption className="flex min-w-0 flex-col text-sm">
                            <span className="truncate font-medium">{cover.personName}</span>
                            <a href={cover.href} className="link text-base-content/60">
                                {cover.treeTitle}
                            </a>
                        </figcaption>
                    </figure>
                )}
                {sections.length ? (
                    sections.map((section) => (
                        <div key={section.slug} className="flex flex-col gap-2">
                            <span className="font-medium text-sm">{section.title}</span>
                            <SelfPersonSelect
                                slug={section.slug}
                                options={section.options}
                                selected={section.selected}
                            />
                        </div>
                    ))
                ) : (
                    <p className="text-base-content/60 text-sm">{t("home.noTrees")}</p>
                )}
            </ProfileSection>
            {me?.role === "admin" && (
                <ProfileSection title={t("profile.demo.title")} hint={t("profile.demo.hint")}>
                    <DemoDataButton />
                </ProfileSection>
            )}
        </SharedProfilePage>
    );
}

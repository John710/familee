import type { ReactNode } from "react";
import { TreeMobileNav } from "@/components/layout/tree-mobile-nav";
import { atLeast } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { getTreeAccess } from "@/lib/tree-access";

export default async function TreeLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ slug: string }>;
}) {
    const [{ slug }, user] = await Promise.all([params, getCurrentUser()]);
    const access = user ? await getTreeAccess(slug, user.id) : null;
    return (
        <>
            {children}
            {access && <TreeMobileNav slug={slug} canEdit={atLeast(access.role, "editor")} />}
        </>
    );
}

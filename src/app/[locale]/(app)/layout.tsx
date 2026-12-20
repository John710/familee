import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteFrame } from "@/components/layout/site-frame";
import { shellLabels } from "@/lib/shell-types";
export default async function AppLayout({ children }: { children: ReactNode }) {
    const t = await getTranslations();
    const labels = shellLabels(await getTranslations("shell"));
    return (
        <SiteFrame
            header={<AppHeader />}
            footer={<SiteFooter name={t("app.title")} labels={labels} />}
            skipLabel={t("suiteAuth.skipToContent")}
        >
            {children}
        </SiteFrame>
    );
}

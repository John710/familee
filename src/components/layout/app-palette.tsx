"use client";
import { useLocale, useTranslations } from "next-intl";
/** Familee domain search adapts server-authorized tree commands and records to the common palette. */
import { useCallback } from "react";
import { useT } from "@/i18n/client";
import { usePathname, useRouter } from "@/i18n/navigation";
import { formatDay } from "@/lib/day";
import { treeSlugOf } from "@/lib/palette";
import type { PaletteResult } from "@/lib/services/palette";
import {
    CommandPalette,
    CommandPaletteButton,
    type PaletteItem,
    type PaletteSection,
    paletteLabels,
} from "./command-palette";
export function AppPaletteButton() {
    return <CommandPaletteButton labels={paletteLabels(useTranslations("suitePalette"))} />;
}
export function AppPalette() {
    const t = useTranslations("palette");
    const tr = useT();
    const locale = useLocale();
    const router = useRouter();
    const slug = treeSlugOf(usePathname());
    const load = useCallback(
        async (query: string, signal: AbortSignal): Promise<PaletteSection[]> => {
            const params = new URLSearchParams({ q: query });
            if (slug) params.set("slug", slug);
            const response = await fetch(`/api/palette?${params}`, { signal });
            const data = (await response.json()) as PaletteResult;
            if (!response.ok || !data.ok) throw new Error("Search failed");
            const commands: PaletteItem[] = data.commands
                .filter(
                    (command) =>
                        !query || t(`commands.${command.key}`).toLowerCase().includes(query),
                )
                .map((command) => ({
                    key: `page-${command.key}`,
                    label: t(`commands.${command.key}`),
                    sublabel: data.treeTitle ?? "",
                    group: "pages",
                    action: "navigate",
                    href: command.href,
                }));
            const sections: PaletteSection[] = commands.length
                ? [{ key: "pages", label: t("pages"), items: commands }]
                : [];
            for (const hit of data.hits) {
                const key = hit.kind;
                let section = sections.find((one) => one.key === key);
                if (!section) {
                    section = {
                        key,
                        label: hit.kind === "tree" ? t("trees") : tr(`search.kinds.${hit.kind}`),
                        items: [],
                    };
                    sections.push(section);
                }
                const day =
                    hit.kind === "photo" && /^\d{4}-\d{2}-\d{2}$/.test(hit.detail)
                        ? formatDay(hit.detail, locale)
                        : "";
                section.items.push({
                    key: `${hit.kind}-${hit.id}`,
                    label:
                        hit.kind === "event"
                            ? tr(`events.${hit.title}`)
                            : hit.title ||
                              (hit.kind === "photo" ? tr("media.one") : tr("common.unknown")),
                    sublabel: [day || hit.detail, hit.treeTitle].filter(Boolean).join(" · "),
                    group: key,
                    action: "navigate",
                    href: hit.href,
                });
            }
            return sections;
        },
        [slug, t, tr, locale],
    );
    return (
        <CommandPalette
            labels={paletteLabels(useTranslations("suitePalette"))}
            storageKey="familee:palette-recents"
            load={load}
            activate={(item) => {
                if (item.href) router.push(item.href);
            }}
            legacyOpenEvent="familee:open-palette"
        />
    );
}

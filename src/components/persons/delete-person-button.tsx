"use client";

/**
 * Familee - the button that deletes one person with all of his data.
 *
 * The warning is the archive's own confirmation dialog: it names the photographs that will go with
 * the person. The server checks the role again and deletes; on success the page goes back to the list.
 */

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { useRouter } from "@/i18n/navigation";
import { deletePersonAction } from "@/lib/api/removal";

export function DeletePersonButton({
    slug,
    personId,
    photos,
}: {
    slug: string;
    personId: string;
    /** How many photographs the person has, shown in the warning. */
    photos: number;
}) {
    const t = useTranslations();
    const confirm = useConfirm();
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    async function onConfirm() {
        const ok = await confirm({
            title: t("person.delete.title"),
            description: t("person.delete.warning", { photos }),
            confirmLabel: t("person.delete.button"),
            danger: true,
        });
        if (!ok) return;
        setError(null);
        startTransition(async () => {
            const result = await deletePersonAction({ slug, personId });
            if (!result.ok) {
                setError(result.message ?? t(result.error as Parameters<typeof t>[0]));
                return;
            }
            router.push(`/trees/${slug}/persons`);
        });
    }

    return (
        <div className="flex flex-col gap-2">
            <button
                type="button"
                className="btn btn-outline btn-error btn-sm w-fit"
                disabled={pending}
                onClick={onConfirm}
            >
                <Trash2 className="size-4" />
                {t("person.delete.button")}
            </button>
            {error && (
                <p role="alert" className="text-error text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}

"use client";

/**
 * Familee - the owner's way to delete a whole tree.
 *
 * Two confirmations: the owner types the tree's address, and then confirms in the archive's own
 * dialog that names what goes: every person, photograph and file, and everything else in the tree.
 */

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { useRouter } from "@/i18n/navigation";
import { deleteTreeAction } from "@/lib/api/removal";

export function DeleteTreeForm({
    slug,
    persons,
    photos,
}: {
    slug: string;
    persons: number;
    photos: number;
}) {
    const t = useTranslations();
    const confirm = useConfirm();
    const router = useRouter();
    const [typed, setTyped] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const matches = typed.trim() === slug;

    async function onConfirm() {
        const ok = await confirm({
            title: t("tree.delete.dialogTitle"),
            description: t("tree.delete.dialogMessage"),
            confirmLabel: t("tree.delete.button"),
            danger: true,
        });
        if (!ok) return;
        setError(null);
        startTransition(async () => {
            const result = await deleteTreeAction({ slug, confirmSlug: typed.trim() });
            if (!result.ok) {
                setError(result.message ?? t(result.error as Parameters<typeof t>[0]));
                return;
            }
            router.push("/trees");
        });
    }

    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm">{t("tree.delete.warning", { persons, photos })}</p>
            <label className="flex flex-col gap-1.5">
                <span className="text-sm">{t("tree.delete.typeSlug", { slug })}</span>
                <input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    className="input w-full max-w-xs"
                    autoComplete="off"
                />
            </label>
            <div>
                <button
                    type="button"
                    className="btn btn-error btn-sm"
                    disabled={!matches || pending}
                    onClick={onConfirm}
                >
                    <Trash2 className="size-4" />
                    {t("tree.delete.button")}
                </button>
            </div>
            {error && (
                <p role="alert" className="text-error text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}

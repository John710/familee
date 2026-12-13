"use client";

/**
 * Familee - the API keys of the signed-in person.
 *
 * A key lets another app read the person's birthdays through GET /api/integrations/birthdays. The
 * raw token is shown once, right after it is created; the list carries only its name, the last four
 * characters and the dates. Revoking asks first, because an app that uses the key stops at once.
 */

import { Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { useRouter } from "@/i18n/navigation";
import { createApiKeyAction, revokeApiKeyAction } from "@/lib/api/api-keys";

export type ApiKeyRow = {
    id: string;
    name: string;
    last4: string | null;
    createdOn: string;
    /** The day the key was last used, already formatted, or null when it never was. */
    lastUsedOn: string | null;
};

export function ApiKeysPanel({ keys }: { keys: ApiKeyRow[] }) {
    const t = useTranslations();
    const confirm = useConfirm();
    const router = useRouter();
    const [name, setName] = useState("");
    const [created, setCreated] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    function onCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setCopied(false);
        startTransition(async () => {
            const result = await createApiKeyAction({ name });
            if (!result.ok) {
                setError(result.message ?? t(result.error as Parameters<typeof t>[0]));
                return;
            }
            setCreated(result.token);
            setName("");
            router.refresh();
        });
    }

    async function onRevoke(key: ApiKeyRow) {
        const ok = await confirm({
            title: t("profile.apiKeys.revokeTitle"),
            description: t("profile.apiKeys.revokeConfirm", { name: key.name }),
            confirmLabel: t("profile.apiKeys.revoke"),
            danger: true,
        });
        if (!ok) return;

        setError(null);
        startTransition(async () => {
            const result = await revokeApiKeyAction({ keyId: key.id });
            if (!result.ok) {
                setError(result.message ?? t(result.error as Parameters<typeof t>[0]));
                return;
            }
            router.refresh();
        });
    }

    function onCopy() {
        if (!created) return;
        void navigator.clipboard
            .writeText(created)
            .then(() => setCopied(true))
            .catch(() => undefined);
    }

    return (
        <div className="flex flex-col gap-4">
            <form onSubmit={onCreate} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">{t("profile.apiKeys.name")}</span>
                    <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={t("profile.apiKeys.namePlaceholder")}
                        className="input w-full max-w-xs"
                        required
                    />
                </label>
                <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                    <Plus className="size-4" />
                    {t("profile.apiKeys.create")}
                </button>
            </form>

            {created && (
                <div className="rounded-box border-warning/40 bg-warning/10 flex flex-col gap-2 border p-3">
                    <span className="text-sm font-medium">{t("profile.apiKeys.createdTitle")}</span>
                    <p className="text-base-content/70 text-xs">
                        {t("profile.apiKeys.createdHint")}
                    </p>
                    <div className="flex items-center gap-2">
                        <code className="bg-base-200 rounded-box min-w-0 flex-1 truncate px-2 py-1 font-mono text-xs">
                            {created}
                        </code>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={onCopy}>
                            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                            {copied ? t("common.copied") : t("common.copy")}
                        </button>
                    </div>
                </div>
            )}

            {keys.length === 0 ? (
                <p className="text-base-content/60 text-sm">{t("profile.apiKeys.empty")}</p>
            ) : (
                <ul className="divide-base-300 rounded-box border-base-300 bg-base-100 flex flex-col divide-y border">
                    {keys.map((key) => {
                        const meta = [
                            key.last4 ? t("profile.apiKeys.last4", { last4: key.last4 }) : null,
                            t("profile.apiKeys.createdOn", { date: key.createdOn }),
                            key.lastUsedOn
                                ? t("profile.apiKeys.lastUsedOn", { date: key.lastUsedOn })
                                : t("profile.apiKeys.neverUsed"),
                        ]
                            .filter(Boolean)
                            .join(" · ");
                        return (
                            <li
                                key={key.id}
                                className="flex items-center justify-between gap-3 px-4 py-3"
                            >
                                <div className="flex min-w-0 items-start gap-3">
                                    <KeyRound className="text-base-content/60 mt-0.5 size-5 shrink-0" />
                                    <div className="flex min-w-0 flex-col">
                                        <span className="truncate text-sm font-medium">
                                            {key.name}
                                        </span>
                                        <span className="text-base-content/60 text-xs">{meta}</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-ghost btn-sm text-error"
                                    onClick={() => void onRevoke(key)}
                                    disabled={pending}
                                >
                                    <Trash2 className="size-4" />
                                    {t("profile.apiKeys.revoke")}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {error && (
                <p role="alert" className="text-error text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}

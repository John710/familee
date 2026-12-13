"use client";

/**
 * Familee - linking the identity-provider sign-in to this account.
 *
 * A user whose provider email is verified is linked automatically on the
 * first provider sign-in. This section is the manual path for accounts the
 * provider did not auto-link (different or unverified email): linking while
 * already signed in proves ownership of the local account, and unlinking is
 * offered only while a password remains as a fallback.
 * (The suite pattern from HomeHub's linked-account.)
 */

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { localizedPath } from "@/i18n/paths";
import type { Locale } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";

export function LinkedAccountSection({
    providerName,
    linkedAccountId,
    hasPassword,
}: {
    providerName: string;
    /** The account row id of the linked provider account, when linked. */
    linkedAccountId?: string;
    hasPassword: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const router = useRouter();
    const confirm = useConfirm();
    const [error, setError] = useState(false);
    const [pending, startTransition] = useTransition();

    function onLink() {
        setError(false);
        startTransition(async () => {
            const { error: linkError } = await authClient.linkSocial({
                provider: "oidc",
                callbackURL: localizedPath(locale as Locale, "/profile"),
                errorCallbackURL: localizedPath(locale as Locale, "/profile"),
            });
            if (linkError) setError(true);
            // On success the browser is redirected away and this never runs.
        });
    }

    async function onUnlink() {
        if (!linkedAccountId) return;
        const ok = await confirm({
            title: t("profile.unlinkSignInTitle"),
            description: t("profile.unlinkSignInDescription", { provider: providerName }),
            confirmLabel: t("profile.unlinkSignIn"),
            danger: true,
        });
        if (!ok) return;
        setError(false);
        startTransition(async () => {
            const { error: unlinkError } = await authClient.unlinkAccount({
                accountId: linkedAccountId,
            });
            if (unlinkError) {
                setError(true);
                return;
            }
            router.refresh();
        });
    }

    return (
        <section className="flex min-w-0 flex-col gap-4">
            <div>
                <h2 className="text-lg font-semibold">{t("profile.signInMethod")}</h2>
                {linkedAccountId ? (
                    <p className="text-base-content/70 text-sm">
                        {t("profile.signInLinked", { provider: providerName })}
                    </p>
                ) : (
                    <p className="text-base-content/70 text-sm">
                        {t("profile.signInNotLinked", { provider: providerName })}
                    </p>
                )}
            </div>
            {linkedAccountId ? (
                hasPassword && (
                    <button
                        type="button"
                        className="btn btn-outline btn-error self-start"
                        disabled={pending}
                        onClick={onUnlink}
                    >
                        {t("profile.unlinkSignIn")}
                    </button>
                )
            ) : (
                <button
                    type="button"
                    className="btn btn-outline self-start"
                    disabled={pending}
                    onClick={onLink}
                >
                    {t("profile.linkSignIn", { provider: providerName })}
                </button>
            )}
            {error && (
                <p role="alert" className="text-error text-sm">
                    {t("errors.generic")}
                </p>
            )}
        </section>
    );
}

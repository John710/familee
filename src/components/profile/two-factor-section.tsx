"use client";

/**
 * Familee - TOTP two-factor management (better-auth twoFactor plugin).
 *
 * Enabling returns a totpURI (shown as the raw secret for manual entry) and
 * one-time backup codes; the authenticator becomes active only after a code
 * verifies. Password sign-ins are then challenged; provider (OIDC) sign-ins
 * are not covered by the plugin and rely on the provider's own login, which
 * the hint text states plainly. Accounts without a credential password
 * manage 2FA passwordlessly (allowPasswordless).
 * (The suite pattern from HomeHub's two-factor-section.)
 */

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";

import { authClient } from "@/lib/auth-client";

export function TwoFactorSection({
    enabled: initiallyEnabled,
    hasPassword,
}: {
    enabled: boolean;
    hasPassword: boolean;
}) {
    const t = useTranslations();
    const router = useRouter();
    const [enabled, setEnabled] = useState(initiallyEnabled);
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [totpUri, setTotpUri] = useState<string | null>(null);
    const [backupCodes, setBackupCodes] = useState<string[]>([]);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState(false);
    const [pending, startTransition] = useTransition();

    const secret = totpUri ? new URL(totpUri).searchParams.get("secret") : null;

    function onEnable(event: FormEvent) {
        event.preventDefault();
        setError(false);
        startTransition(async () => {
            const result = await authClient.twoFactor.enable(hasPassword ? { password } : {});
            const data = result.data;
            if (result.error || !data || data.method !== "totp") {
                setError(true);
                return;
            }
            setTotpUri(data.totpURI);
            setBackupCodes(data.backupCodes ?? []);
        });
    }

    function onVerify(event: FormEvent) {
        event.preventDefault();
        setError(false);
        startTransition(async () => {
            const result = await authClient.twoFactor.verifyTotp({ code });
            if (result.error) {
                setError(true);
                return;
            }
            setEnabled(true);
            setTotpUri(null);
            setCode("");
            setPassword("");
            router.refresh();
        });
    }

    function onDisable() {
        setError(false);
        startTransition(async () => {
            const result = await authClient.twoFactor.disable(hasPassword ? { password } : {});
            if (result.error) {
                setError(true);
                return;
            }
            setEnabled(false);
            setPassword("");
            router.refresh();
        });
    }

    function onRegenerate() {
        setError(false);
        startTransition(async () => {
            const result = await authClient.twoFactor.generateBackupCodes(
                hasPassword ? { password } : {},
            );
            if (result.error) {
                setError(true);
                return;
            }
            setBackupCodes(result.data?.backupCodes ?? []);
        });
    }

    async function onCopyCodes() {
        await navigator.clipboard.writeText(backupCodes.join("\n"));
        setCopied(true);
    }

    const backupList = backupCodes.length > 0 && (
        <div className="flex flex-col gap-2">
            <p className="text-base-content/70 text-sm">{t("profile.backupCodesHint")}</p>
            <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
                {backupCodes.map((backupCode) => (
                    <li key={backupCode} className="bg-base-200 rounded px-2 py-1">
                        {backupCode}
                    </li>
                ))}
            </ul>
            <button type="button" className="btn btn-ghost btn-sm self-start" onClick={onCopyCodes}>
                {copied ? t("profile.copied") : t("common.copy")}
            </button>
        </div>
    );

    const passwordField = hasPassword && (
        <label className="flex flex-col gap-1 text-sm">
            <span className="text-base-content/60">{t("profile.twoFactorPassword")}</span>
            <input
                type="password"
                className="input input-sm w-full max-w-xs"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
            />
        </label>
    );

    return (
        <section className="flex min-w-0 flex-col gap-4">
            <div>
                <h2 className="text-lg font-semibold">{t("profile.twoFactor")}</h2>
                <p className="text-base-content/60 text-sm">{t("profile.twoFactorHint")}</p>
            </div>

            {enabled ? (
                <>
                    <p className="text-success text-sm">{t("profile.twoFactorEnabled")}</p>
                    {backupList}
                    <div className="flex flex-wrap items-end gap-2">
                        {passwordField}
                        <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={pending}
                            onClick={onRegenerate}
                        >
                            {t("profile.regenerateBackupCodes")}
                        </button>
                        <button
                            type="button"
                            className="btn btn-outline btn-error btn-sm"
                            disabled={pending}
                            onClick={onDisable}
                        >
                            {t("profile.disableTwoFactor")}
                        </button>
                    </div>
                </>
            ) : totpUri ? (
                <>
                    <p className="text-base-content/70 text-sm">{t("profile.enterSecret")}</p>
                    {secret && <code className="font-mono text-sm break-all">{secret}</code>}
                    {backupList}
                    <form className="flex flex-wrap items-end gap-2" onSubmit={onVerify}>
                        <label className="flex flex-col gap-1 text-sm">
                            <span className="text-base-content/60">{t("profile.verifyCode")}</span>
                            <input
                                className="input input-sm w-full max-w-40"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                required
                                value={code}
                                onChange={(event) => setCode(event.target.value)}
                            />
                        </label>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                            {t("profile.verifyAndEnable")}
                        </button>
                    </form>
                </>
            ) : (
                <form className="flex flex-wrap items-end gap-2" onSubmit={onEnable}>
                    {passwordField}
                    <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
                        {t("profile.enableTwoFactor")}
                    </button>
                </form>
            )}

            {error && (
                <p role="alert" className="text-error text-sm">
                    {t("profile.twoFactorFailed")}
                </p>
            )}
        </section>
    );
}

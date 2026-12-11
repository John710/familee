"use client";

/**
 * Familee - the sign-in form
 *
 * Calls better-auth from the browser; the session cookie is set by the server.
 * The error text is always the generic "wrong email or password": it must not
 * reveal whether an account exists. When the OIDC provider is configured, a
 * "continue with" button sits under the password form. After a correct
 * password the two-factor plugin may ask for a TOTP (or backup) code before
 * any session exists; that challenge replaces the form.
 */

import { LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";

import { OidcButton } from "@/components/auth/oidc-button";
import { authClient } from "@/lib/auth-client";

/** `next` already carries the language prefix (see localizedPath), so next/navigation is used. */
export function SignInForm({
    next,
    oidcProviderName,
    oidcFailed = false,
}: {
    next: string;
    /** Set when an identity provider is configured; shows the OIDC button. */
    oidcProviderName?: string;
    /** The OIDC round trip bounced back with an error. */
    oidcFailed?: boolean;
}) {
    const t = useTranslations();
    const router = useRouter();
    const [error, setError] = useState<string | null>(() =>
        oidcFailed ? t("auth.oidcFailed") : null,
    );
    const [pending, startTransition] = useTransition();
    // Second-factor challenge after a correct password (twoFactor plugin):
    // the credential sign-in succeeded but no session exists yet.
    const [challenge, setChallenge] = useState(false);
    const [backupMode, setBackupMode] = useState(false);
    const [code, setCode] = useState("");
    const [trustDevice, setTrustDevice] = useState(true);

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const identifier = String(form.get("email") ?? "").trim();
        const password = String(form.get("password") ?? "");

        setError(null);
        startTransition(async () => {
            let challenged = false;
            const callbacks = {
                onSuccess: (ctx: { data?: { twoFactorRedirect?: boolean } | null }) => {
                    if (ctx.data?.twoFactorRedirect) challenged = true;
                },
            };
            // An address goes to the e-mail sign-in, anything else is a user name.
            const result = identifier.includes("@")
                ? await authClient.signIn.email({ email: identifier, password }, callbacks)
                : await authClient.signIn.username({ username: identifier, password }, callbacks);
            if (result.error) {
                // A refused attempt says so; the wrong-password text stays generic on purpose.
                setError(
                    result.error.status === 429
                        ? t("auth.tooManyAttempts")
                        : t("auth.invalidCredentials"),
                );
                return;
            }
            if (challenged) {
                setChallenge(true);
                return;
            }
            router.replace(next);
            router.refresh();
        });
    }

    function onChallenge(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
            const result = backupMode
                ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice })
                : await authClient.twoFactor.verifyTotp({ code, trustDevice });
            if (result.error) {
                setError(t("auth.twoFactorFailed"));
                return;
            }
            router.replace(next);
            router.refresh();
        });
    }

    if (challenge) {
        return (
            <form onSubmit={onChallenge} className="card card-border bg-base-100 w-full max-w-sm">
                <div className="card-body gap-4">
                    <h1 className="font-serif text-2xl font-semibold">
                        {t("auth.twoFactorTitle")}
                    </h1>
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm font-medium">
                            {backupMode ? t("auth.twoFactorBackupCode") : t("auth.twoFactorCode")}
                        </span>
                        <input
                            name="code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            required
                            className="input w-full"
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                        />
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="checkbox checkbox-primary checkbox-sm"
                            checked={trustDevice}
                            onChange={(event) => setTrustDevice(event.target.checked)}
                        />
                        {t("auth.twoFactorTrustDevice")}
                    </label>
                    {error && (
                        <p role="alert" className="text-error text-sm">
                            {error}
                        </p>
                    )}
                    <button type="submit" className="btn btn-primary w-full" disabled={pending}>
                        {t("auth.twoFactorVerify")}
                    </button>
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm w-full"
                        onClick={() => {
                            setBackupMode((value) => !value);
                            setCode("");
                            setError(null);
                        }}
                    >
                        {backupMode ? t("auth.twoFactorUseCode") : t("auth.twoFactorUseBackup")}
                    </button>
                </div>
            </form>
        );
    }

    return (
        <form onSubmit={onSubmit} className="card card-border bg-base-100 w-full max-w-sm">
            <div className="card-body gap-4">
                <h1 className="font-serif text-2xl font-semibold">{t("auth.signInTitle")}</h1>
                <p className="text-base-content/70 text-sm">{t("auth.signInSubtitle")}</p>

                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">{t("auth.emailOrUsername")}</span>
                    <input
                        name="email"
                        type="text"
                        autoComplete="username"
                        required
                        className="input w-full"
                    />
                </label>

                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium">{t("auth.password")}</span>
                    <input
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        className="input w-full"
                    />
                </label>

                {error && (
                    <p role="alert" className="text-error text-sm">
                        {error}
                    </p>
                )}

                <button type="submit" className="btn btn-primary w-full" disabled={pending}>
                    <LogIn className="size-4" />
                    {t("auth.signIn")}
                </button>

                {oidcProviderName && (
                    <OidcButton
                        providerName={oidcProviderName}
                        callbackPath={next.replace(/^\/(en|ru)/, "") || "/"}
                        errorPath="/sign-in"
                        onError={() => setError(t("auth.oidcFailed"))}
                    />
                )}
            </div>
        </form>
    );
}

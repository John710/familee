"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountForm } from "@/components/auth/account-form";
import { registrationFields } from "@/components/auth/registration-fields";
import { isAccountLogin, normalizeAccountEmail } from "@/lib/account-login";
import { setupAction } from "@/lib/api/access";
import { validatePassword } from "@/lib/validation";
export function SetupForm({ signInPath }: { signInPath: string }) {
    const t = useTranslations("suiteAuth");
    const translate = useTranslations();
    const router = useRouter();
    return (
        <AccountForm
            title={t("setup")}
            hint={t("setupHint")}
            submitLabel={t("createAccount")}
            fields={registrationFields(t, translate("registration.invalidLogin"))}
            onSubmit={async (values) => {
                const email = normalizeAccountEmail(values.email);
                const passwordError = validatePassword(values.password);
                if (!isAccountLogin(values.username))
                    throw new Error(translate("registration.invalidLogin"));
                if (!email) throw new Error(translate("registration.invalidEmail"));
                if (passwordError) throw new Error(translate(passwordError));
                const result = await setupAction({
                    name: values.username,
                    username: values.username,
                    email,
                    password: values.password,
                });
                if (!result.ok) throw new Error(result.message ?? t("error"));
                router.replace(signInPath);
                router.refresh();
            }}
        />
    );
}

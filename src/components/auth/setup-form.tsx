"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { AccountForm } from "@/components/auth/account-form";
import { setupAction } from "@/lib/api/access";
import { authClient } from "@/lib/auth-client";
export function SetupForm({ next }: { next: string }) {
    const t = useTranslations("suiteAuth");
    const router = useRouter();
    return (
        <AccountForm
            title={t("setup")}
            hint={t("setupHint")}
            submitLabel={t("createAccount")}
            fields={[
                { name: "name", label: t("name"), autoComplete: "name", required: true },
                {
                    name: "email",
                    label: t("email"),
                    type: "email",
                    autoComplete: "email",
                    required: true,
                },
                {
                    name: "password",
                    label: t("password"),
                    type: "password",
                    autoComplete: "new-password",
                    required: true,
                },
                {
                    name: "passwordConfirm",
                    label: t("passwordConfirm"),
                    type: "password",
                    autoComplete: "new-password",
                    required: true,
                },
            ]}
            onSubmit={async (values) => {
                const result = await setupAction({
                    name: values.name,
                    email: values.email,
                    password: values.password,
                });
                if (!result.ok) throw new Error(result.message ?? t("error"));
                const signed = await authClient.signIn.email({
                    email: result.email,
                    password: values.password,
                });
                if (signed.error) throw new Error(t("invalidCredentials"));
                router.replace(next);
                router.refresh();
            }}
        />
    );
}

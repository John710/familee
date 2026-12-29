"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountForm } from "@/components/auth/account-form";
import { registrationFields } from "@/components/auth/registration-fields";
import { isAccountLogin } from "@/lib/account-login";
import { acceptInvitationAction } from "@/lib/api/access";
import { authClient } from "@/lib/auth-client";
export function InviteAcceptForm({
    token,
    email,
    mode,
    redirectTo,
}: {
    token: string;
    email: string;
    mode: "signed-in" | "new";
    redirectTo: string;
}) {
    const t = useTranslations("suiteAuth");
    const registration = useTranslations("registration");
    const router = useRouter();
    return (
        <AccountForm
            title={t("invite")}
            submitLabel={t("accept")}
            fields={
                mode === "new" ? registrationFields(t, registration("invalidLogin"), email) : []
            }
            onSubmit={async (values) => {
                if (mode === "new" && !isAccountLogin(values.username))
                    throw new Error(registration("invalidLogin"));
                const result = await acceptInvitationAction({
                    token,
                    name: mode === "new" ? values.username : undefined,
                    username: mode === "new" ? values.username : undefined,
                    email: mode === "new" ? email : undefined,
                    password: mode === "new" ? values.password : undefined,
                });
                if (!result.ok) throw new Error(result.message ?? t("error"));
                if (mode === "new") {
                    const signed = await authClient.signIn.email({
                        email,
                        password: values.password,
                    });
                    if (signed.error) throw new Error(t("invalidCredentials"));
                }
                router.replace(redirectTo);
                router.refresh();
            }}
        />
    );
}

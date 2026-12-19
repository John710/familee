"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountForm } from "@/components/auth/account-form";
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
    const router = useRouter();
    return (
        <AccountForm
            title={t("invite")}
            submitLabel={t("accept")}
            fields={
                mode === "new"
                    ? [
                          { name: "name", label: t("name"), autoComplete: "name", required: true },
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
                      ]
                    : []
            }
            onSubmit={async (values) => {
                const result = await acceptInvitationAction({
                    token,
                    name: mode === "new" ? values.name : undefined,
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

"use client";

/**
 * Familee - the button that signs the person out of this device
 *
 * It ends the session on the server, then leads to the sign-in page. It sits in the profile menu.
 */

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
    const t = useTranslations("auth");
    const router = useRouter();
    const [pending, startTransition] = useTransition();

    function onClick() {
        startTransition(async () => {
            await authClient.signOut();
            router.replace("/sign-in");
            router.refresh();
        });
    }

    return (
        <button
            type="button"
            className="rounded-field hover:bg-base-200 flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors disabled:opacity-60"
            onClick={onClick}
            disabled={pending}
        >
            <LogOut className="text-base-content/60 size-4" aria-hidden="true" />
            {t("signOut")}
        </button>
    );
}

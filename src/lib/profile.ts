import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { defaultLocale, locales } from "@/i18n/routing";
import { apiResult } from "@/i18n/server-messages";
import { auth } from "@/lib/auth";
import { createAvatarStore } from "@/lib/avatar-store";
import { env } from "@/lib/env";
import { rejectUntrustedMutation } from "@/lib/mutation-origin";
import { hasPasswordCredential } from "@/lib/password-credential";
import { createProfileApi } from "@/lib/profile-api";

const users = schema.users;
const avatars = createAvatarStore(() => path.join(env.MEDIA_ROOT, "avatars"));
export const profileApi = createProfileApi({
    locales,
    avatar: avatars,
    origin: rejectUntrustedMutation,
    hasPassword: hasPasswordCredential,
    async actor(request) {
        const session = await auth.api.getSession({ headers: request.headers });
        return session ? session.user.id : null;
    },
    async read(id) {
        const [row] = await db
            .select({
                id: users.id,
                name: users.name,
                username: users.username,
                displayUsername: users.displayUsername,
                email: users.email,
                image: users.image,
                locale: users.locale,
            })
            .from(users)
            .where(eq(users.id, String(id)))
            .limit(1);
        return row ? { ...row } : null;
    },
    async update(id, input) {
        const { locale, ...rest } = input;
        delete rest.clearLegacyAvatar;
        await db
            .update(users)
            .set({
                ...rest,
                ...(locale === undefined ? {} : { locale: locale ?? defaultLocale }),
                updatedAt: new Date(),
            })
            .where(eq(users.id, String(id)));
    },
    error: (_request, status) =>
        apiResult(
            {
                ok: false,
                error:
                    status === 401
                        ? "auth.needSignIn"
                        : status === 403
                          ? "auth.noPermission"
                          : status === 404
                            ? "errors.notFound"
                            : status === 409
                              ? "errors.conflict"
                              : status < 500
                                ? "validation.required"
                                : "errors.generic",
            },
            { status },
        ),
});

import { oidcEnabled, oidcProviderName } from "@/lib/env";
import { createProfileAuthApi, type ProfileAuthApi } from "@/lib/profile-auth-api";
export const profileAuthApi = createProfileAuthApi({
    profile: profileApi,
    api: auth.api as unknown as ProfileAuthApi,
    providerName: oidcEnabled ? oidcProviderName : null,
    hasPassword: hasPasswordCredential,
    async twoFactorEnabled(id) {
        const [row] = await db
            .select({ enabled: users.twoFactorEnabled })
            .from(users)
            .where(eq(users.id, String(id)))
            .limit(1);
        return !!row?.enabled;
    },
});

import { randomUUID } from "node:crypto";
import { and } from "drizzle-orm";
import { insertReturning } from "@/db/helpers";
import { affectedRows } from "@/lib/db-result";
import { createProfileKeyApi } from "@/lib/profile-key-api";
import { listApiKeys } from "@/lib/services/api-keys";

const keys = schema.apiKey;
export const profileKeyApi = createProfileKeyApi({
    profile: profileApi,
    token: { prefix: "fl_" },
    list: (owner) => listApiKeys(String(owner)),
    async create(owner, record) {
        return insertReturning(
            keys,
            { id: randomUUID(), ...record, userId: String(owner), createdAt: new Date() },
            keys.id,
        );
    },
    async remove(owner, id) {
        if (!/^[a-f0-9-]{36}$/i.test(id)) return false;
        return (
            affectedRows(
                await db.delete(keys).where(and(eq(keys.id, id), eq(keys.userId, String(owner)))),
            ) > 0
        );
    },
});

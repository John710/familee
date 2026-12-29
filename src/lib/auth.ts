import { normalizeAccountEmail } from "@/lib/account-login";

/**
 * Familee - the authentication server (better-auth)
 *
 * Accounts are created only from an invitation or by the first-run setup, so
 * public sign-up is switched off (disableSignUp). The server code creates users
 * through auth.$context (see src/lib/accounts.ts), never through the HTTP endpoint.
 *
 * Users, sessions, accounts and verifications live in Postgres under the
 * familee schema; the table and column names come from
 * db/migrations/0000_init.sql (usePlural and the camelCase properties of the
 * Drizzle mirror in src/db/schema/auth.ts). There is no cache in front of
 * them: sessions are read from Postgres, the sign-in counter lives in the
 * process (see sign-in-guard.ts). The underlying reset token is verified by Better Auth.
 */

import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth, twoFactor, username } from "better-auth/plugins";
import { and, count, eq } from "drizzle-orm";
import { db, dialect, dialectSchema, schema } from "@/db";
import {
    ACCOUNT_LOGIN_MAX,
    ACCOUNT_LOGIN_MIN,
    hasAccountLoginCharacters,
} from "@/lib/account-login";
import {
    accountEmailOptions,
    accountMailEnabled,
    accountVerification,
    sendAccountMail,
} from "@/lib/account-mail";
import { acquireDbLock } from "@/lib/db-lock";
import { env, oidcEnabled } from "@/lib/env";
import { canOidcCreateAccount } from "@/lib/oidc";
import { oidcDiscoveryUrl, oidcProfileName } from "@/lib/oidc-profile";
import { hasPasswordCredential } from "@/lib/password-credential";
import { NEW_PASSWORD_MAX, NEW_PASSWORD_MIN } from "@/lib/profile-contract";
import { proxyIpOptions } from "@/lib/proxy-ip";
import { deliverResetLink } from "@/lib/reset-link-delivery";
import {
    clearSignInAttempts,
    isSignInPath,
    reserveSignInAttempt,
    signInAllowed,
    signInAttemptsKey,
    signInCounterName,
    signInFailed,
    signInIdentifier,
} from "@/lib/sign-in-guard";

const ONE_DAY = 60 * 60 * 24;

/** How long a reset link handed out by an administrator stays valid. */
export const RESET_LINK_SECONDS = 60 * 60;

/**
 * Sign-in attempts are counted per account, not per address: the address a request comes
 * from can be forged when the archive is reached without a proxy, the account name cannot.
 * Ten failed attempts within fifteen minutes stop the next ones until the window passes.
 *
 * The counter key of the account a sign-in request names. A user name is looked up and counted
 * under the account's e-mail address, so /sign-in/email and /sign-in/username share a counter;
 * the username plugin compares names in lower case, and so does the lookup.
 */
async function signInCounterKey(path: string, body: unknown): Promise<string | null> {
    const identifier = signInIdentifier(path, body);
    if (!identifier) return null;

    let accountEmail: string | null = null;
    if (path === "/sign-in/username") {
        const [row] = await db
            .select({ email: schema.users.email })
            .from(schema.users)
            .where(eq(schema.users.username, identifier.toLowerCase()))
            .limit(1);
        accountEmail = row?.email ?? null;
    }
    return signInAttemptsKey(signInCounterName(identifier, accountEmail));
}

/**
 * The proxies in front of the archive, from TRUSTED_PROXIES (comma-separated addresses or
 * CIDR ranges): in the Traefik mode the network Traefik shares with the app. Without it,
 * better-auth reads the client address from X-Forwarded-For only when there is a single
 * address in it; with it, the proxies are skipped and the client is the first address that is
 * not one of them. Empty in the address-and-port mode, where there is no proxy.
 */
const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = env;

const oidcPlugin =
    oidcEnabled && OIDC_ISSUER && OIDC_CLIENT_ID && OIDC_CLIENT_SECRET
        ? genericOAuth({
              config: [
                  {
                      providerId: "oidc",
                      name: "OIDC",
                      // OIDC_ISSUER is the provider's base issuer URL; better-auth wants
                      // the discovery document URL, derived in lib/oidc.ts. The callback
                      // to register at the provider is `<BETTER_AUTH_URL>/api/auth/callback/oidc`.
                      discoveryUrl: oidcDiscoveryUrl(OIDC_ISSUER),
                      clientId: OIDC_CLIENT_ID,
                      clientSecret: OIDC_CLIENT_SECRET,
                      scopes: ["openid", "profile", "email"],
                      // The user name is mandatory locally, but providers vary in which
                      // profile claims they send; fall back like the suite does.
                      mapProfileToUser: (profile) => {
                          const name = oidcProfileName(profile);
                          return name ? { name } : {};
                      },
                  },
              ],
          })
        : undefined;

const proxyOptions = proxyIpOptions(env.TRUSTED_PROXIES);

export const auth = betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,

    advanced: {
        ipAddress: proxyOptions,
    },

    database: drizzleAdapter(db, {
        provider: dialect,
        schema: dialectSchema,
        usePlural: true,
    }),

    ...(accountMailEnabled ? { emailVerification: accountVerification } : {}),
    emailAndPassword: {
        enabled: true,
        /** No public sign-up: see the note above. */
        disableSignUp: true,
        minPasswordLength: NEW_PASSWORD_MIN,
        maxPasswordLength: NEW_PASSWORD_MAX,
        resetPasswordTokenExpiresIn: RESET_LINK_SECONDS,

        /**
         * An authorized tree administrator hands the link to the member. The delivery
         * hook is scoped to the issuance call, so there is no shared mailbox of reset URLs.
         */
        sendResetPassword: async ({ user, url }) => {
            if (!deliverResetLink(user.id, url) && accountMailEnabled)
                sendAccountMail(user.email, url, "reset");
        },
        /**
         * A reset is how a stolen account is taken back, so it ends every session of the
         * account, including one opened with the old password. better-auth keeps them otherwise.
         */
        revokeSessionsOnPasswordReset: true,
    },

    session: {
        /** A month, refreshed once a day while the person is using the archive. */
        expiresIn: 30 * ONE_DAY,
        updateAge: ONE_DAY,
        /** Postgres keeps the session. */
        storeSessionInDatabase: true,
    },

    user: {
        changeEmail: accountEmailOptions,
        additionalFields: {
            /** The one-time first-administrator marker (see users.bootstrap_key); never accepted from clients. */
            bootstrapKey: { type: "string", required: false, input: false, returned: false },
        },
    },

    account: {
        accountLinking: {
            enabled: true,
            // Local accounts are created by invitation, without local email
            // verification, so requiring it would block every invited user's
            // first provider sign-in. Implicit linking instead trusts the
            // provider's `email_verified` claim alone.
            requireLocalEmailVerified: false,
        },
    },

    /**
     * The choke point for accounts the adapter creates (the provider callback):
     * only the very first user may arrive that way and becomes the
     * administrator. Setup and invitation accounts are written by
     * src/lib/accounts.ts directly and never pass this hook; signing in to an
     * existing account never reaches it either.
     */
    databaseHooks: {
        user: {
            create: {
                before: async (userRecord, context) => {
                    const countUsers = async () => {
                        const [row] = await db.select({ value: count() }).from(schema.users);
                        return row?.value ?? 0;
                    };
                    let userCount = await countUsers();
                    if (userCount === 0) {
                        // The first-admin claim is serialized in the database (lib/db-lock.ts,
                        // the HomeHub pattern): hold the lease from the re-count until the
                        // after hook releases it, so two racing first sign-ins cannot both
                        // become administrators.
                        const release = await acquireDbLock("initial-setup");
                        userCount = await countUsers();
                        if (userCount > 0) {
                            await release();
                        } else if (context?.context) {
                            (
                                context.context as { famileeSetupRelease?: () => Promise<void> }
                            ).famileeSetupRelease = release;
                        } else {
                            await release();
                            throw APIError.from("FORBIDDEN", {
                                code: "REGISTRATION_CLOSED",
                                message: "Setup requires a request context",
                            });
                        }
                    }
                    if (!canOidcCreateAccount(userCount)) {
                        throw APIError.from("FORBIDDEN", {
                            code: "REGISTRATION_CLOSED",
                            message: "Registration is closed: an invitation is required",
                        });
                    }
                    return {
                        data: {
                            ...userRecord,
                            role: "admin" as const,
                            bootstrapKey: "initial-admin",
                        },
                    };
                },
                after: async (_createdUser, context) => {
                    const ctx = context?.context as
                        | { famileeSetupRelease?: () => Promise<void> }
                        | undefined;
                    if (ctx?.famileeSetupRelease) {
                        await ctx.famileeSetupRelease();
                        delete ctx.famileeSetupRelease;
                    }
                },
            },
        },
    },

    /**
     * better-auth's own limiter counts by address. Its default for sign-in is three attempts in
     * ten seconds, which is too strict for a family archive where several people sign in at
     * once. Ten attempts a minute from one address is enough for a person who mistypes.
     */
    rateLimit: {
        enabled: true,
        // Behind a proxy the address of the client is known, so the per-address rule counts it.
        // Without one (the address-and-port mode) every request would share one counter, so the
        // rule is off there; the limit per account above still holds.
        customRules: {
            "/sign-in/email":
                proxyOptions.trustedProxies.length > 0 ? { window: 60, max: 10 } : false,
            "/sign-in/username":
                proxyOptions.trustedProxies.length > 0 ? { window: 60, max: 10 } : false,
        },
    },

    /**
     * The counter of an account holds its attempts. Before the endpoint runs, the attempt reserves
     * its place atomically and is refused past the limit, so parallel requests cannot all pass one
     * reading of the counter. After it, a success clears the counter and a refusal keeps its
     * place. Keeping successes counted, as the first version did, locked a family out after ten
     * ordinary sign-ins in a quarter of an hour.
     */
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            if (
                ctx.path === "/change-email" &&
                (typeof ctx.body?.newEmail !== "string" ||
                    !normalizeAccountEmail(ctx.body.newEmail))
            ) {
                throw APIError.from("BAD_REQUEST", {
                    code: "INVALID_EMAIL",
                    message: "Invalid email",
                });
            }
            if (ctx.path === "/unlink-account" && typeof ctx.body?.accountId === "string") {
                const session = await getSessionFromCtx(ctx);
                if (session) {
                    const userId = session.user.id;
                    const accounts = schema.accounts;
                    const [target] = await db
                        .select({ provider: accounts.providerId })
                        .from(accounts)
                        .where(
                            and(eq(accounts.id, ctx.body.accountId), eq(accounts.userId, userId)),
                        )
                        .limit(1);
                    if (target?.provider === "oidc" && !(await hasPasswordCredential(userId))) {
                        throw APIError.from("FORBIDDEN", {
                            code: "PASSWORD_CREDENTIAL_REQUIRED",
                            message: "A password credential is required before unlinking OIDC",
                        });
                    }
                }
            }
            if (!isSignInPath(ctx.path)) return;
            const key = await signInCounterKey(ctx.path, ctx.body);
            if (!key) return;

            if (!signInAllowed(reserveSignInAttempt(key))) {
                throw new APIError("TOO_MANY_REQUESTS", {
                    message: "Too many sign-in attempts. Try again in a few minutes.",
                });
            }
        }),
        after: createAuthMiddleware(async (ctx) => {
            if (!isSignInPath(ctx.path)) return;
            if (signInFailed(ctx.context.returned)) return;
            const key = await signInCounterKey(ctx.path, ctx.body);
            if (key) clearSignInAttempts(key);
        }),
    },

    /** Lets the route handlers set the session cookie. */
    plugins: [
        /** Sign-in by username as well as by e-mail; see the profile page. */
        username({
            minUsernameLength: ACCOUNT_LOGIN_MIN,
            maxUsernameLength: ACCOUNT_LOGIN_MAX,
            usernameValidator: hasAccountLoginCharacters,
        }),
        // TOTP second factor for password sign-ins. The plugin challenges only
        // the credential sign-in endpoints, so provider sign-ins rely on the
        // provider's own login instead; allowPasswordless lets a provider-only
        // account manage 2FA without a password it does not have.
        twoFactor({ issuer: "Familee", allowPasswordless: true }),
        ...(oidcPlugin ? [oidcPlugin] : []),
        nextCookies(),
    ],
});

export type Auth = typeof auth;

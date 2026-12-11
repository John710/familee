/**
 * Familee - pure helpers for the OIDC (`genericOAuth`) sign-in.
 *
 * Kept free of env/db imports so the decision logic is unit-testable:
 * how an issuer turns into a discovery URL, how a display name is picked
 * from provider claims, and who may arrive through the provider at all.
 * (The suite pattern from HomeHub's lib/oidc.ts.)
 */

/** The discovery document path OIDC providers publish under their issuer. */
const DISCOVERY_PATH = "/.well-known/openid-configuration";

/**
 * Turns the configured issuer into the URL better-auth fetches discovery from.
 *
 * `OIDC_ISSUER` holds the issuer itself (`https://auth.example.com`, a Keycloak
 * `…/realms/<realm>`, an Authentik `…/application/o/<slug>/`) — the address an
 * operator copies from the provider. better-auth's `discoveryUrl` expects the
 * discovery document URL, so the well-known path is appended unless the value
 * already is the document URL.
 */
export function oidcDiscoveryUrl(issuer: string): string {
    const base = issuer.trim().replace(/\/+$/, "");
    return base.endsWith(DISCOVERY_PATH) ? base : `${base}${DISCOVERY_PATH}`;
}

/** A claim value as a non-empty string, or undefined. */
function claimString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * Picks the display name for an OIDC profile.
 *
 * Providers differ in what they send with the `profile` scope: some return
 * only `preferred_username`, others only `given_name`. Falls back to the
 * email local part so the mandatory user name is never empty.
 */
export function oidcProfileName(profile: Record<string, unknown>): string | undefined {
    const direct =
        claimString(profile.name) ??
        claimString(profile.preferred_username) ??
        claimString(profile.nickname);
    if (direct) return direct;
    const given = claimString(profile.given_name);
    const family = claimString(profile.family_name);
    const combined = [given, family].filter(Boolean).join(" ");
    if (combined) return combined;
    const email = claimString(profile.email);
    return email?.split("@")[0] || undefined;
}

/**
 * Whether an OIDC callback may create an account.
 *
 * Familee has no public registration: accounts are created by the first-run
 * setup or by accepting a tree invitation (both write through
 * src/lib/accounts.ts, which never passes this hook). Through the provider,
 * only the very first user may arrive — that sign-in claims the
 * administrator slot. Every later account comes into being through setup or
 * an invitation first and then links its provider sign-in by verified email;
 * signing in to an existing account never reaches this hook.
 */
export function canOidcCreateAccount(userCount: number): boolean {
    return userCount === 0;
}

/** The linked-account facts the profile page needs, from better-auth's account list. */
export interface LinkedAccountInfo {
    hasPassword: boolean;
    oidcLinkedAccountId?: string;
}

/** Picks the credential/OIDC facts out of a linked-accounts list. */
export function linkedAccountInfo(
    accounts: readonly { id: string; providerId: string }[],
): LinkedAccountInfo {
    const oidc = accounts.find((a) => a.providerId === "oidc");
    return {
        hasPassword: accounts.some((a) => a.providerId === "credential"),
        oidcLinkedAccountId: oidc?.id,
    };
}

/**
 * Familee - the OIDC decision helpers: discovery URL derivation, profile-name
 * fallbacks, linked-account facts and who may arrive through the provider.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { canOidcCreateAccount } from "@/lib/oidc";
import { linkedAccountInfo, oidcDiscoveryUrl, oidcProfileName } from "@/lib/oidc-profile";

test("oidcDiscoveryUrl appends the well-known path to an issuer", () => {
    assert.equal(
        oidcDiscoveryUrl("https://auth.example.com"),
        "https://auth.example.com/.well-known/openid-configuration",
    );
    assert.equal(
        oidcDiscoveryUrl("https://auth.example.com/realms/familee/"),
        "https://auth.example.com/realms/familee/.well-known/openid-configuration",
    );
    const url = "https://auth.example.com/.well-known/openid-configuration";
    assert.equal(oidcDiscoveryUrl(url), url);
});

test("oidcProfileName prefers name, then preferred_username, then given/family, then email", () => {
    assert.equal(oidcProfileName({ name: "Ada", preferred_username: "ada" }), "Ada");
    assert.equal(oidcProfileName({ preferred_username: "ada" }), "ada");
    assert.equal(oidcProfileName({ given_name: "Ada", family_name: "Lovelace" }), "Ada Lovelace");
    assert.equal(oidcProfileName({ email: "ada@example.com" }), "ada");
    assert.equal(oidcProfileName({ name: "  ", email: 42 }), undefined);
});

test("canOidcCreateAccount allows only the very first user", () => {
    assert.equal(canOidcCreateAccount(0), true);
    assert.equal(canOidcCreateAccount(1), false);
    assert.equal(canOidcCreateAccount(5), false);
});

test("linkedAccountInfo detects password and provider accounts", () => {
    assert.deepEqual(
        linkedAccountInfo([
            { id: "a1", providerId: "credential" },
            { id: "a2", providerId: "oidc" },
        ]),
        { hasPassword: true, oidcLinkedAccountId: "a2" },
    );
    assert.deepEqual(linkedAccountInfo([{ id: "a2", providerId: "oidc" }]), {
        hasPassword: false,
        oidcLinkedAccountId: "a2",
    });
    assert.deepEqual(linkedAccountInfo([]), { hasPassword: false, oidcLinkedAccountId: undefined });
});

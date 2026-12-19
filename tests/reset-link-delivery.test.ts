import assert from "node:assert/strict";
import { test } from "node:test";

import { collectResetLink, deliverResetLink } from "@/lib/reset-link-delivery";

test("simultaneous reset issuances for one user each receive their own link", async () => {
    const user = "member";
    const results = await Promise.all(
        ["fixture:first", "fixture:second"].map((url) =>
            collectResetLink(user, async () => {
                await Promise.resolve();
                deliverResetLink(user, url);
            }),
        ),
    );
    assert.deepEqual(results, ["fixture:first", "fixture:second"]);
});

test("delivery stays bound to its user and request", async () => {
    const unbound = Promise.resolve().then(() => deliverResetLink("member", "fixture:outside"));
    const noDelivery = await collectResetLink("member", async () => {
        await unbound;
        deliverResetLink("other", "fixture:wrong-user");
    });
    assert.equal(noDelivery, null);

    const link = await collectResetLink("member", async () => {
        deliverResetLink("member", "fixture:first");
        deliverResetLink("member", "fixture:ignored");
    });
    assert.equal(link, "fixture:first");
});

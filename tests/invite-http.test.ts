/** Real invitation route and account inserts; only request-context/localization boundaries are stubbed. */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { before, describe, it } from "node:test";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { pauseInsert } from "./invite-pause.mjs";

const file = path.join(mkdtempSync(path.join(os.tmpdir(), "familee-invites-")), "test.db");
process.env.DATABASE_URL = `file:${file}`;
process.env.BETTER_AUTH_SECRET = "invite-test-secret-0123456789abcdef";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.TRUSTED_PROXIES = "";
process.env.MEDIA_ROOT = path.dirname(file);
process.env.OIDC_ISSUER = "";
process.env.OIDC_CLIENT_ID = "";
process.env.OIDC_CLIENT_SECRET = "";
const state: { current: { id: string; email: string } | null } = { current: null };
const key = "familee-real-invite-http";
Object.assign(globalThis, { [key]: state });
registerHooks({
    resolve(specifier, context, next) {
        let source: string | undefined;
        if (specifier === "next/headers")
            source =
                "export const headers=async()=>new Headers();export const cookies=async()=>({get(){},set(){}});";
        if (specifier === "@/lib/session")
            source = `export const getCurrentUser=async()=>globalThis[${JSON.stringify(key)}].current;`;
        if (specifier === "@/i18n/server-messages")
            source = "export const apiResult=async value=>Response.json(value);";
        if (specifier === "next-intl/server")
            source = "export const getTranslations=async()=>key=>key;";
        return source
            ? { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true }
            : next(specifier, context);
    },
});
let db: typeof import("@/db").db;
let schema: typeof import("@/db").schema;
let sqlite: Database.Database;
let owner: { id: string; email: string };
let route: typeof import("@/app/api/invite/[token]/route").POST;
const treeId = randomUUID();
async function invitation(token: string, email = `${token}@example.com`) {
    const id = randomUUID();
    await db.insert(schema.invitations).values({
        id,
        treeId,
        email,
        role: "editor",
        tokenHash: createHash("sha256").update(token).digest("hex"),
        invitedBy: owner.id,
        expiresAt: new Date("2099-01-01"),
        createdAt: new Date("2000-01-01"),
    });
    return id;
}
async function receipt(id: string) {
    const [row] = await db.select().from(schema.invitations).where(eq(schema.invitations.id, id));
    assert.ok(row);
    return row;
}
function accept(token: string, email = `${token}@example.com`) {
    return route(
        new Request(`http://localhost:3000/api/invite/${token}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                name: "Fixture",
                username: token,
                email,
                password: "fixture-password-123",
            }),
        }),
        { params: Promise.resolve({ token }) },
    );
}
before(async () => {
    await import("../db/migrate.mjs");
    ({ db, schema } = await import("@/db"));
    const { createAccount } = await import("@/lib/accounts");
    owner = await createAccount({
        email: "owner@example.com",
        name: "Owner",
        password: "fixture-password-123",
        setup: true,
    });
    await db
        .insert(schema.trees)
        .values({ id: treeId, slug: "fixture", title: "Fixture", createdBy: owner.id });
    ({ POST: route } = await import("@/app/api/invite/[token]/route"));
    sqlite = new Database(file);
    sqlite.pragma("foreign_keys=ON");
});
describe("Familee invitation HTTP lifecycle", () => {
    it("only accepts the recipient email and leaves the link usable after a mismatch", async () => {
        const id = await invitation("recipient");
        const mismatch = await (await accept("recipient", "wrong@example.com")).json();
        assert.equal(mismatch.error, "registration.invitationEmailMismatch");
        assert.equal((await receipt(id)).acceptedAt, null);
        assert.equal((await receipt(id)).reservationToken, null);
        assert.equal((await (await accept("recipient", "Recipient@example.com")).json()).ok, true);
        assert.ok((await receipt(id)).acceptedAt);
    });

    it("retries after an early credential failure without orphan user/account/session", async () => {
        const id = await invitation("credentialretry");
        sqlite.exec(
            "CREATE TRIGGER fail_credential BEFORE INSERT ON accounts BEGIN SELECT RAISE(ABORT,'fixture credential failure'); END",
        );
        try {
            await assert.rejects(accept("credentialretry"), /fixture credential failure/);
            const row = await receipt(id);
            assert.equal(row.acceptedAt, null);
            assert.equal(row.acceptedBy, null);
            assert.equal(row.reservationToken, null);
            assert.equal(
                sqlite
                    .prepare("SELECT id FROM users WHERE email='credentialretry@example.com'")
                    .get(),
                undefined,
            );
        } finally {
            sqlite.exec("DROP TRIGGER fail_credential");
        }
        assert.equal((await (await accept("credentialretry")).json()).ok, true);
        const orphans = sqlite
            .prepare(
                "SELECT count(*) n FROM accounts a LEFT JOIN users u ON u.id=a.user_id WHERE u.id IS NULL UNION ALL SELECT count(*) n FROM sessions s LEFT JOIN users u ON u.id=s.user_id WHERE u.id IS NULL",
            )
            .all() as { n: number }[];
        assert.deepEqual(
            orphans.map((row) => row.n),
            [0, 0],
        );
    });
    it("a delayed user INSERT cannot create a second account after a successor", async () => {
        const id = await invitation("stalled");
        const pause = pauseInsert(
            db,
            schema.users,
            (row: { email?: string }) => row.email === "stalled@example.com",
        );
        const old = accept("stalled");
        try {
            await pause.waiting;
            await db
                .update(schema.invitations)
                .set({ reservedUntil: new Date(0) })
                .where(eq(schema.invitations.id, id));
            assert.equal((await (await accept("stalled")).json()).ok, true);
            const winner = await receipt(id);
            pause.resume();
            const failed = await (await old).json();
            assert.equal(failed.ok, false);
            assert.equal(failed.error, "auth.accountExists");
            assert.deepEqual(await receipt(id), winner);
            assert.equal(
                (
                    sqlite
                        .prepare("SELECT count(*) n FROM users WHERE email='stalled@example.com'")
                        .get() as { n: number }
                ).n,
                1,
            );
        } finally {
            pause.resume();
            pause.restore();
        }
    });
    it("an existing matching user is never compensated and receives the membership", async () => {
        const id = await invitation("existing", owner.email);
        state.current = owner;
        try {
            assert.equal((await (await accept("existing")).json()).ok, true);
            assert.equal((await receipt(id)).acceptedBy, owner.id);
            assert.ok(sqlite.prepare("SELECT id FROM users WHERE id=?").get(owner.id));
            assert.ok(sqlite.prepare("SELECT id FROM accounts WHERE user_id=?").get(owner.id));
        } finally {
            state.current = null;
        }
    });
    it("rejects revoked or expired invites without account creation", async () => {
        for (const token of ["revoked", "expired"]) {
            const id = await invitation(token);
            await db
                .update(schema.invitations)
                .set(
                    token === "revoked"
                        ? { revokedAt: new Date() }
                        : { expiresAt: new Date(Date.now() - 1) },
                )
                .where(eq(schema.invitations.id, id));
            assert.equal((await (await accept(token)).json()).ok, false);
            assert.equal(
                sqlite.prepare("SELECT id FROM users WHERE email=?").get(`${token}@example.com`),
                undefined,
            );
        }
    });
});

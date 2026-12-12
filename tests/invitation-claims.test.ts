/** Real invitation service through MySQL SQL/result shapes, backed by temporary SQLite. */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { after, before, describe, it } from "node:test";
import Database from "better-sqlite3";
import { datetime, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { drizzle } from "drizzle-orm/mysql-proxy";

const sqlite = new Database(":memory:");
sqlite.exec(`
  CREATE TABLE trees (id TEXT PRIMARY KEY, slug TEXT);
  CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE);
  CREATE TABLE invitations (id TEXT PRIMARY KEY, tree_id TEXT, email TEXT, role TEXT,
    token_hash TEXT, expires_at TEXT, accepted_at TEXT, accepted_by TEXT, revoked_at TEXT,
    reservation_token TEXT, reserved_until TEXT);
  CREATE TABLE tree_members (tree_id TEXT, user_id TEXT, role TEXT, PRIMARY KEY(tree_id,user_id));
  INSERT INTO trees VALUES ('tree', 'family');
`);
const text = (name: string) => varchar(name, { length: 191 });
const schema = {
    trees: mysqlTable("trees", { id: text("id"), slug: text("slug") }),
    users: mysqlTable("users", { id: text("id"), email: text("email") }),
    invitations: mysqlTable("invitations", {
        id: text("id"),
        treeId: text("tree_id"),
        email: text("email"),
        role: text("role"),
        tokenHash: text("token_hash"),
        expiresAt: datetime("expires_at", { mode: "date" }),
        acceptedAt: datetime("accepted_at", { mode: "date" }),
        acceptedBy: text("accepted_by"),
        revokedAt: datetime("revoked_at", { mode: "date" }),
        reservationToken: text("reservation_token"),
        reservedUntil: datetime("reserved_until", { mode: "date" }),
    }),
    treeMembers: mysqlTable("tree_members", {
        treeId: text("tree_id"),
        userId: text("user_id"),
        role: text("role"),
    }),
};
const db = drizzle(async (sql, params, method) => {
    const statement = sqlite.prepare(sql);
    if (method === "all") return { rows: statement.raw().all(...params) };
    const result = statement.run(...params);
    return { rows: [{ affectedRows: result.changes, insertId: Number(result.lastInsertRowid) }] };
});
let failCreation = false;
let creations = 0;
let current: { id: string; email: string } | null = null;
const state = {
    db,
    schema,
    async createAccount(input: { email: string }) {
        creations++;
        if (failCreation) throw new Error("fixture creation failed");
        const id = randomUUID();
        sqlite.prepare("INSERT INTO users VALUES (?, ?)").run(id, input.email);
        return { id, email: input.email };
    },
    async getCurrentUser() {
        return current;
    },
};
const key = "familee-invitation-claim-fixture";
Object.assign(globalThis, { [key]: state });
const entry = `const state = globalThis[${JSON.stringify(key)}];`;
const stubs: Record<string, string> = {
    "@/db": `${entry} export const db = state.db; export const schema = state.schema; export const dialect = "mysql";`,
    "@/lib/accounts": `${entry} export const createAccount = state.createAccount; export const hasAnyAccount = async () => true; export class AccountExistsError extends Error {} export class SetupClosedError extends Error {}`,
    "@/lib/session": `${entry} export const getCurrentUser = state.getCurrentUser;`,
    "@/lib/audit": "export const writeAudit = async () => {};",
};
const hook = registerHooks({
    resolve(specifier, context, next) {
        const source =
            specifier === "./index" && context.parentURL?.endsWith("/src/db/helpers.ts")
                ? stubs["@/db"]
                : stubs[specifier];
        return source
            ? { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true }
            : next(specifier, context);
    },
});
let accept: typeof import("@/lib/services/access").acceptInvitation;
before(async () => {
    ({ acceptInvitation: accept } = await import("@/lib/services/access"));
});
after(() => {
    hook.deregister();
    Reflect.deleteProperty(globalThis, key);
    sqlite.close();
});

function invite(code: string) {
    sqlite
        .prepare(
            "INSERT INTO invitations (id,tree_id,email,role,token_hash,expires_at) VALUES (?,?,?,?,?,?)",
        )
        .run(
            code,
            "tree",
            `${code}@example.org`,
            "editor",
            createHash("sha256").update(code).digest("hex"),
            "2099-01-01 00:00:00",
        );
    return { token: code, name: "Fixture", password: "fixture-password-123" };
}
function row(code: string) {
    return sqlite.prepare("SELECT * FROM invitations WHERE id=?").get(code) as Record<
        string,
        unknown
    >;
}
describe("invitation state transitions on MySQL", () => {
    it("creates the account and membership when reservation changes its own predicate", async () => {
        assert.deepEqual(await accept(invite("success")), {
            ok: true,
            email: "success@example.org",
            slug: "family",
        });
        const stored = row("success");
        assert.ok(stored.accepted_at);
        assert.ok(stored.accepted_by);
        assert.equal(stored.reservation_token, null);
        assert.ok(
            sqlite.prepare("SELECT * FROM tree_members WHERE user_id=?").get(stored.accepted_by),
        );
        assert.deepEqual(await accept({ token: "success" }), {
            ok: false,
            error: "auth.invitationUsed",
        });
    });
    it("releases a failed creation and permits a retry", async () => {
        const input = invite("retry");
        failCreation = true;
        try {
            await assert.rejects(accept(input), /fixture creation failed/);
        } finally {
            failCreation = false;
        }
        assert.equal(row("retry").reservation_token, null);
        assert.equal(row("retry").accepted_at, null);
        assert.equal((await accept(input)).ok, true);
    });
    it("allows one parallel consumer and never creates an account for the losing claim", async () => {
        const input = invite("parallel");
        const before = creations;
        const results = await Promise.all([accept(input), accept(input)]);
        assert.equal(results.filter((result) => result.ok).length, 1);
        assert.equal(creations - before, 1);
    });
    it("accepts an existing matching account without creating another one", async () => {
        const input = invite("existing");
        current = { id: "existing-user", email: "existing@example.org" };
        sqlite.prepare("INSERT INTO users VALUES (?,?)").run(current.id, current.email);
        const before = creations;
        try {
            assert.equal((await accept(input)).ok, true);
            assert.equal(row("existing").accepted_by, current.id);
            assert.equal(creations, before);
        } finally {
            current = null;
        }
    });
});

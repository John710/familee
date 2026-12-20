/** Photo queries exercise the migrated SQLite schema, tree boundaries and portable ordering. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { it } from "node:test";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/db/schema-sqlite";

it("gallery reads exclude other trees, keep undated files last and reject a missing event before ingestion", async () => {
    const sqlite = new Database(":memory:");
    const key = "suitePhotoQueryFixture";
    let hooks: ReturnType<typeof registerHooks> | undefined;
    try {
        sqlite.pragma("foreign_keys = ON");
        for (const name of fs
            .readdirSync("db/migrations-sqlite")
            .filter((name) => name.endsWith(".sql"))
            .sort()) {
            sqlite.exec(fs.readFileSync(`db/migrations-sqlite/${name}`, "utf8"));
        }
        const db = drizzle(sqlite, { schema });
        Object.assign(globalThis, { [key]: { db, schema } });
        hooks = registerHooks({
            resolve(specifier, context, next) {
                let source: string | undefined;
                if (specifier === "@/db")
                    source = `const f=globalThis.${key};export const db=f.db,schema=f.schema,dialect="sqlite";`;
                if (specifier === "@/lib/media-ingestion")
                    source =
                        'export async function storeMedia(){throw new Error("Unexpected media write")}';
                if (specifier === "@/lib/audit")
                    source =
                        'export async function writeAudit(){throw new Error("Unexpected audit write")}';
                if (source)
                    return {
                        shortCircuit: true,
                        url: `data:text/javascript,${encodeURIComponent(source)}`,
                    };
                return next(specifier, context);
            },
        });
        const owner = randomUUID(),
            tree = randomUUID(),
            otherTree = randomUUID();
        const at = new Date("2026-06-01T00:00:00Z");
        await db
            .insert(schema.users)
            .values({
                id: owner,
                email: "photo-fixture@example.test",
                name: "Fixture",
                createdAt: at,
                updatedAt: at,
            });
        await db.insert(schema.trees).values([
            {
                id: tree,
                slug: "photo-fixture",
                title: "Fixture",
                createdBy: owner,
                createdAt: at,
                updatedAt: at,
            },
            {
                id: otherTree,
                slug: "other-photo-fixture",
                title: "Other",
                createdBy: owner,
                createdAt: at,
                updatedAt: at,
            },
        ]);
        const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()] as const;
        await db.insert(schema.media).values(
            ids.map((id, index) => ({
                id,
                treeId: index === 3 ? otherTree : tree,
                storageKey: `fixture-${id}`,
                checksumSha256: index.toString(16).padStart(64, "0"),
                mimeType: "image/webp",
                kind: "photo" as const,
                byteSize: 1,
                takenStart: [null, "2024-01-01", "2025-01-01", "2026-01-01"][index],
                uploadedBy: owner,
                createdAt: at,
                updatedAt: at,
            })),
        );
        const { listTreePhotos, listLooseMedia, findMediaFile } = await import(
            "@/lib/photo-queries"
        );
        const expected = [ids[2], ids[1], ids[0]];
        assert.deepEqual(
            (await listTreePhotos(tree)).map((row) => row.mediaId),
            expected,
        );
        const loose = await listLooseMedia(tree);
        assert.deepEqual(
            loose.map((row) => row.mediaId),
            expected,
        );
        assert.ok(loose.every((row) => row.deletable));
        assert.equal(await findMediaFile(tree, ids[3], "original"), null);
        const { addEventPhoto } = await import("@/lib/photos");
        assert.deepEqual(
            await addEventPhoto({
                treeId: tree,
                eventId: randomUUID(),
                userId: owner,
                source: Buffer.from("not-uploaded"),
                originalFilename: null,
            }),
            { ok: false, error: "event.notFound" },
        );
    } finally {
        hooks?.deregister();
        Reflect.deleteProperty(globalThis, key);
        sqlite.close();
    }
});

/** Real SQLite and filesystem coverage for publication of a photo and its variants. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, it } from "node:test";
import Database from "better-sqlite3";
import sharp from "sharp";

const directory = mkdtempSync(path.join(tmpdir(), "familee-photo-publication-"));
const database = path.join(directory, "fixture.db");
const mediaDirectory = path.join(directory, "media");
process.env.DATABASE_URL = "file:" + database;
process.env.MEDIA_ROOT = mediaDirectory;
const sqlite = new Database(database);
after(() => {
    sqlite.close();
    rmSync(directory, { recursive: true, force: true });
});

for (const name of readdirSync("db/migrations-sqlite")
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync(path.join("db/migrations-sqlite", name), "utf8"));
}
const { db, schema } = await import("@/db");
const { storeMedia } = await import("@/lib/media-ingestion");

function storedFiles(): string[] {
    return readdirSync(mediaDirectory, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name));
}

it("rolls back a rejected variant insert and retries without losing the checksum winner", async () => {
    const userId = randomUUID();
    const treeId = randomUUID();
    const at = new Date();
    await db.insert(schema.users).values({
        id: userId,
        email: "media-publication@example.test",
        name: "Fixture",
        createdAt: at,
        updatedAt: at,
    });
    await db.insert(schema.trees).values({
        id: treeId,
        slug: "publication",
        title: "Publication",
        createdBy: userId,
        createdAt: at,
        updatedAt: at,
    });
    const source = await sharp({
        create: { width: 16, height: 16, channels: 3, background: "#80a66d" },
    })
        .png()
        .toBuffer();
    const upload = {
        source,
        originalFilename: "fixture.png",
        declaredType: "image/png",
        userId,
        treeId,
    };
    sqlite.exec(
        "CREATE TRIGGER reject_variant BEFORE INSERT ON media_variants BEGIN SELECT RAISE(ABORT, 'fixture rejection'); END",
    );
    try {
        assert.deepEqual(await storeMedia(upload), { ok: false, error: "media.errors.failed" });
        assert.deepEqual(await db.select().from(schema.media), []);
        assert.deepEqual(await db.select().from(schema.mediaVariants), []);
        assert.deepEqual(storedFiles(), []);
    } finally {
        sqlite.exec("DROP TRIGGER reject_variant");
    }

    const [first, second] = await Promise.all([storeMedia(upload), storeMedia(upload)]);
    assert.ok(first.ok && second.ok);
    assert.equal(first.mediaId, second.mediaId);
    assert.notEqual(first.existed, second.existed);
    const rows = await db.select().from(schema.media);
    assert.equal(rows.length, 1);
    assert.ok(Math.abs((rows[0]?.createdAt.getTime() ?? 0) - Date.now()) < 60_000);
    const variants = await db.select().from(schema.mediaVariants);
    assert.equal(variants.length, 3);
    for (const variant of variants) {
        assert.ok(Math.abs(variant.createdAt.getTime() - Date.now()) < 60_000);
    }
    assert.deepEqual(
        storedFiles().sort(),
        variants
            .map(({ storageKey }) => path.join(mediaDirectory, ...storageKey.split("/")))
            .sort(),
    );
});

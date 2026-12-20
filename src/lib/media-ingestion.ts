/** Store uploaded media and adopt checksum winners without overwriting another request's files. */

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, schema, writeBatch } from "@/db";
import { WriteBatchError } from "@/lib/db-write-batch";
import { exifDateFrom, exifDay } from "@/lib/exif-date";
import { classifyMedia, type MediaKind } from "@/lib/media-kind";
import {
    binaryKey,
    type MediaVariantName,
    mediaFileSize,
    removeMediaFiles,
    variantKeys,
    writeMediaFile,
} from "@/lib/media-storage";
import { processPhoto } from "@/lib/photo-process";
import type { PhotoError } from "@/lib/photos";
import { isUniqueViolation } from "@/lib/sql-errors";

/**
 * The outcome of storing a file. `kind` is the kind of the stored row, which for a file that was
 * already there is what it was filed as the first time, not what this upload's name suggests.
 */
type StoredMedia =
    | { ok: true; mediaId: string; kind: MediaKind; existed: boolean }
    | { ok: false; error: PhotoError };

/**
 * Stores a file in the tree: the bytes on disk and the rows in the database. A photograph goes
 * through the picture pipeline and is kept as three WebP variants; a document, a recording or a
 * film is kept exactly as it came, under the extension its kind table chose. The same file again is
 * not stored twice; the existing record is returned instead.
 */
export async function storeMedia(input: {
    treeId: string;
    userId: string;
    source: Buffer;
    originalFilename: string | null;
    /** The type the browser declared; only a hint, the kind table has the last word. */
    declaredType?: string | null;
}): Promise<StoredMedia> {
    const checksum = createHash("sha256").update(input.source).digest("hex");

    const [existing] = await db
        .select({ id: schema.media.id, kind: schema.media.kind })
        .from(schema.media)
        .where(
            and(eq(schema.media.treeId, input.treeId), eq(schema.media.checksumSha256, checksum)),
        )
        .limit(1);
    if (existing) return adoptExisting(input.treeId, checksum);

    const classified = classifyMedia(input.declaredType, input.originalFilename);
    if (!classified.processable) {
        return storeBinary({ ...input, checksum, classified });
    }

    const processed = await processPhoto(input.source);
    if (!processed.ok) return processed;
    const photo = processed.photo;

    // Each attempt owns its paths. A losing checksum race must never overwrite
    // or remove the variants belonging to the successful upload.
    const storageId = randomBytes(32).toString("hex");
    const keys = variantKeys(input.treeId, storageId);
    const names = Object.keys(keys) as MediaVariantName[];
    const written: string[] = [];
    try {
        for (const name of names) {
            // Include partially written files in cleanup when writeFile rejects.
            written.push(keys[name]);
            await writeMediaFile(keys[name], photo.variants[name].data);
        }
    } catch {
        await removeMediaFiles(written);
        return { ok: false, error: "media.errors.failed" };
    }

    try {
        // The moment the camera wrote into the file, when it wrote one: the reader is pure and
        // never throws, so a broken Exif block costs nothing but a missing date.
        const moment = exifDateFrom(input.source);
        const mediaId = randomUUID();
        await writeBatch([
            db.insert(schema.media).values({
                id: mediaId,
                treeId: input.treeId,
                kind: "photo",
                storageKey: keys.original,
                checksumSha256: checksum,
                originalFilename: input.originalFilename,
                mimeType: "image/webp",
                byteSize: photo.variants.original.data.length,
                width: photo.width,
                height: photo.height,
                takenStart: moment ? exifDay(moment) : null,
                takenQualifier: "exact",
                takenPrecision: "day",
                uploadedBy: input.userId,
            }),
            db.insert(schema.mediaVariants).values(
                names.map((name) => ({
                    mediaId,
                    variant: name,
                    format: "webp",
                    storageKey: keys[name],
                    width: photo.variants[name].width,
                    height: photo.variants[name].height,
                    byteSize: photo.variants[name].data.length,
                })),
            ),
        ]);
        return { ok: true, mediaId, kind: "photo", existed: false };
    } catch (error) {
        // Only a proved rollback authorizes file cleanup. An uncertain COMMIT may have published them.
        if (error instanceof WriteBatchError && error.safeToRemoveFiles) {
            await removeMediaFiles(written);
            if (isUniqueViolation(error)) return adoptExisting(input.treeId, checksum);
        }
        return { ok: false, error: "media.errors.failed" };
    }
}

/**
 * Stores a file that is not a picture: one copy of the bytes under the extension of its kind, a row
 * that carries the kind and the type the archive serves it as, and no variants. Sound and film are
 * kept whole on purpose, so a player can seek in them with a Range request.
 */
async function storeBinary(input: {
    treeId: string;
    userId: string;
    source: Buffer;
    originalFilename: string | null;
    checksum: string;
    classified: ReturnType<typeof classifyMedia>;
}): Promise<StoredMedia> {
    const storageId = randomBytes(32).toString("hex");
    const key = binaryKey(input.treeId, storageId, input.classified.extension);

    try {
        await writeMediaFile(key, input.source);
    } catch {
        await removeMediaFiles([key]);
        return { ok: false, error: "media.errors.failed" };
    }

    try {
        const mediaId = randomUUID();
        await writeBatch([
            db.insert(schema.media).values({
                id: mediaId,
                treeId: input.treeId,
                kind: input.classified.kind,
                storageKey: key,
                checksumSha256: input.checksum,
                originalFilename: input.originalFilename,
                mimeType: input.classified.mimeType,
                byteSize: input.source.length,
                uploadedBy: input.userId,
            }),
        ]);
        return { ok: true, mediaId, kind: input.classified.kind, existed: false };
    } catch (error) {
        if (error instanceof WriteBatchError && error.safeToRemoveFiles) {
            await removeMediaFiles([key]);
            if (isUniqueViolation(error)) return adoptExisting(input.treeId, input.checksum);
        }
        return { ok: false, error: "media.errors.failed" };
    }
}

/**
 * After a checksum race lost, the record another request wrote is adopted: the loser removes its
 * own files and links the winner's file instead.
 */
async function adoptExisting(treeId: string, checksum: string): Promise<StoredMedia> {
    const [winner] = await db
        .select({
            id: schema.media.id,
            kind: schema.media.kind,
            storageKey: schema.media.storageKey,
        })
        .from(schema.media)
        .where(and(eq(schema.media.treeId, treeId), eq(schema.media.checksumSha256, checksum)))
        .limit(1);
    if (!winner || (await mediaFileSize(winner.storageKey)) === null)
        return { ok: false, error: "media.errors.failed" };
    if (winner.kind === "photo") {
        const variants = await db
            .select({
                variant: schema.mediaVariants.variant,
                storageKey: schema.mediaVariants.storageKey,
            })
            .from(schema.mediaVariants)
            .where(eq(schema.mediaVariants.mediaId, winner.id));
        // Legacy variant sets are allowed; a photo without its original variant is unpublished.
        if (
            !variants.some((row) => row.variant === "original") ||
            (await Promise.all(variants.map((row) => mediaFileSize(row.storageKey)))).some(
                (size) => size === null,
            )
        )
            return { ok: false, error: "media.errors.failed" };
    }
    return { ok: true, mediaId: winner.id, kind: winner.kind, existed: true };
}

/** Familee SQL, authorization and translated test payloads for delivery settings. */
import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db, schema, writeBatch } from "@/db";
import { encryptSecret } from "@/lib/crypto";
import { withDbLock } from "@/lib/db-lock";
import { sendPushToAll, sendShoutrrr } from "@/lib/delivery-senders";
import { profileApi } from "@/lib/profile";
import { ProfileError } from "@/lib/profile-contract";
import { createProfileDeliveryApi } from "@/lib/profile-delivery-api";
import { createDeliveryStore } from "@/lib/profile-delivery-store";
import { assertUrlAllowed } from "@/lib/server/ssrf";

const user = schema.users;
const pushSubscription = schema.pushSubscriptions;
const digest = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex");
const owned = (id: string, endpoint: string) =>
    and(eq(pushSubscription.userId, id), eq(pushSubscription.endpointHash, digest(endpoint)));

export const deliveryStore = createDeliveryStore<string>({
    async settings(id) {
        const [row] = await db
            .select({
                publicKey: user.vapidPublicKey,
                privateKey: user.vapidPrivateKey,
                subject: user.vapidSubject,
                targets: user.shoutrrrUrl,
            })
            .from(user)
            .where(eq(user.id, id))
            .limit(1);
        return row;
    },
    async subscribed(id, endpoint) {
        const [row] = await db
            .select({ id: pushSubscription.id })
            .from(pushSubscription)
            .where(owned(id, endpoint))
            .limit(1);
        return Boolean(row);
    },
    rotate: (id, keys) =>
        writeBatch([
            db
                .update(user)
                .set({
                    vapidPublicKey: keys.publicKey,
                    vapidPrivateKey: keys.privateKey,
                    vapidSubject: keys.subject,
                    updatedAt: new Date(),
                })
                .where(eq(user.id, id)),
            db.delete(pushSubscription).where(eq(pushSubscription.userId, id)),
        ]),
    async putSubscription(owner, { endpoint, keys }) {
        const values = { p256Dh: keys.p256dh, auth: keys.auth };
        const [row] = await db
            .select({ userId: pushSubscription.userId })
            .from(pushSubscription)
            .where(eq(pushSubscription.endpointHash, digest(endpoint)))
            .limit(1);
        if (row && row.userId !== owner) throw new ProfileError(409);
        if (row) {
            await db.update(pushSubscription).set(values).where(owned(owner, endpoint));
        } else {
            await db.insert(pushSubscription).values({
                ...values,
                endpoint,
                endpointHash: digest(endpoint),
                userId: owner,
                id: randomUUID(),
                createdAt: new Date(),
            });
        }
    },
    async dropSubscription(id, endpoint) {
        await db.delete(pushSubscription).where(owned(id, endpoint));
    },
    async setTargets(id, encrypted) {
        await db
            .update(user)
            .set({ shoutrrrUrl: encrypted, updatedAt: new Date() })
            .where(eq(user.id, id));
    },
    encrypt: encryptSecret,
    checkEndpoint: assertUrlAllowed,
    locked: (id, operation) => withDbLock("delivery:" + id, operation),
    async testBell(id) {
        const t = await getTranslations("suiteDeliveryTest");
        await db.insert(schema.notifications).values({
            id: randomUUID(),
            userId: id,
            type: "test",
            title: t("title"),
            message: t("bell"),
            data: { href: "/" },
            createdAt: new Date(),
        });
    },
    async testPush(id) {
        const t = await getTranslations("suiteDeliveryTest");
        return sendPushToAll(
            id,
            JSON.stringify({
                title: t("title"),
                body: t("push"),
                tag: "test",
                data: { url: "/" },
            }),
        );
    },
    async testTargets(value) {
        const t = await getTranslations("suiteDeliveryTest");
        await sendShoutrrr(value, { title: t("title"), message: t("shoutrrr") });
    },
});

export const profileDeliveryApi = createProfileDeliveryApi<string>({
    profile: profileApi,
    owner: String,
    ...deliveryStore,
});

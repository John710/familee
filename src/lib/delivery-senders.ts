/** Familee bindings for guarded suite Web Push and Shoutrrr delivery. */
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { decryptSecret } from "@/lib/crypto";
import { createNotificationGateway } from "@/lib/notification-gateway-core";
import { guardedFetch } from "@/lib/server/http-fetch";
import { resolveAllowedAddress } from "@/lib/server/ssrf";
import { createShoutrrrDelivery } from "@/lib/shoutrrr-delivery";
import { deliverWebPush } from "@/lib/web-push-delivery";

const subscriptions = schema.pushSubscriptions;
const users = schema.users;

export const sendShoutrrr = createShoutrrrDelivery({
    binary: "familee-shoutrrr",
    decrypt: decryptSecret,
    gateway: () => createNotificationGateway(resolveAllowedAddress),
    async postWebhook(url, body) {
        const response = await guardedFetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body,
            signal: AbortSignal.timeout(15_000),
        });
        await response.body?.cancel().catch(() => undefined);
        return response.status;
    },
});

export async function sendPushToAll(userId: string, payload: string) {
    const [vapid] = await db
        .select({
            publicKey: users.vapidPublicKey,
            privateKey: users.vapidPrivateKey,
            subject: users.vapidSubject,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
    if (!vapid?.publicKey || !vapid.privateKey) return { sent: 0, failed: 0 };
    const rows = await db
        .select({
            endpoint: subscriptions.endpoint,
            p256dh: subscriptions.p256Dh,
            auth: subscriptions.auth,
        })
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId));
    let privateKey: string;
    try {
        privateKey = decryptSecret(vapid.privateKey);
    } catch {
        return { sent: 0, failed: rows.length };
    }

    return deliverWebPush({
        subscriptions: rows,
        payload,
        vapid: {
            publicKey: vapid.publicKey,
            privateKey,
            subject: vapid.subject || "mailto:admin@localhost",
        },
        async post(endpoint, request) {
            const response = await guardedFetch(endpoint, {
                method: "POST",
                headers: request.headers,
                body: request.body && new Uint8Array(request.body),
                signal: AbortSignal.timeout(10_000),
                redirect: "manual",
            });
            await response.body?.cancel().catch(() => undefined);
            return response.status;
        },
        async retire(sub) {
            await db
                .delete(subscriptions)
                .where(
                    and(
                        eq(subscriptions.userId, userId),
                        eq(subscriptions.endpoint, sub.endpoint),
                        eq(subscriptions.p256Dh, sub.p256dh),
                        eq(subscriptions.auth, sub.auth),
                    ),
                );
        },
    });
}

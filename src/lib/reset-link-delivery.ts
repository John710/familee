/** Deliver a generated reset URL only to the authorized issuance call that requested it. */
import { AsyncLocalStorage } from "node:async_hooks";

const issuance = new AsyncLocalStorage<{ userId: string; url: string | null }>();

export async function collectResetLink(
    userId: string,
    requestLink: () => Promise<unknown>,
): Promise<string | null> {
    const delivery = { userId, url: null as string | null };
    await issuance.run(delivery, requestLink);
    return delivery.url;
}

/** Better Auth invokes this hook after creating its expiring token. */
export function deliverResetLink(userId: string, url: string): boolean {
    const delivery = issuance.getStore();
    if (delivery?.userId === userId && delivery.url === null) delivery.url = url;
    return delivery !== undefined;
}

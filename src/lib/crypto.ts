/** Notification secrets use the suite envelope and Familee's persisted base64 key. */
import { env } from "@/lib/env";
import {
    decodeSecretKey,
    decryptVersionedSecret,
    encryptVersionedSecret,
} from "./secret-crypto.mjs";

function key(): Buffer {
    return decodeSecretKey(env.APP_ENCRYPTION_KEY, "base64", "APP_ENCRYPTION_KEY");
}

export function encryptSecret(value: string): string {
    return encryptVersionedSecret(value, key());
}

export function decryptSecret(value: string): string {
    return decryptVersionedSecret(value, key());
}

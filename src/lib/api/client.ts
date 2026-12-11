/**
 * Familee - the browser's way to the API
 *
 * Every write and every client-side read goes through a route handler under src/app/api; this is the
 * one place that knows how to call one. It sends JSON and returns the parsed body. Failures arrive
 * in the suite envelope `{error: "CODE", message}` at a non-200 status; they are normalized back
 * to the service-result shape `{ok: false, error, message}` the components branch on, so a
 * component shows `result.message` (already localized) instead of translating the code.
 */

function normalize<T>(status: number, body: unknown): T {
    if (
        status >= 400 &&
        body !== null &&
        typeof body === "object" &&
        !Array.isArray(body) &&
        (body as { ok?: unknown }).ok !== true
    ) {
        return { ...(body as Record<string, unknown>), ok: false } as T;
    }
    return body as T;
}

export async function apiSend<T>(
    path: string,
    method: "POST" | "PUT" | "PATCH" | "DELETE",
    body?: unknown,
): Promise<T> {
    const response = await fetch(path, {
        method,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return normalize<T>(response.status, await response.json().catch(() => null));
}

export async function apiGet<T>(path: string): Promise<T> {
    const response = await fetch(path, { method: "GET" });
    return normalize<T>(response.status, await response.json().catch(() => null));
}

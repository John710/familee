/**
 * Familee - the browser's way to the API
 *
 * Every write and every client-side read goes through a route handler under src/app/api; this is the
 * one place that knows how to call one. It sends JSON and returns the parsed body, which carries the
 * same `{ ok, error }` result the callers used to get from a server action.
 */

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
    return (await response.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
    const response = await fetch(path, { method: "GET" });
    return (await response.json()) as T;
}

/**
 * Familee - the constraint violations the drivers report, told apart on every dialect
 *
 * postgres.js raises a constraint violation as a PostgresError carrying the SQLSTATE in `code`
 * (23505 unique, 23503 foreign key, 23514 check); MySQL reports `ER_DUP_ENTRY` (errno 1062) and
 * the foreign-key errnos 1451/1452, SQLite the `SQLITE_CONSTRAINT_*` codes. Drizzle wraps what
 * the driver throws in a DrizzleQueryError and keeps the original in `cause`, so the code is
 * looked for along the chain of causes. The callers turn a recognized violation into a message
 * for the person or into a retry, never into an error page. The checks live here so every
 * caller reads the driver the same way (the HomeHub pattern in db/helpers.ts).
 */

/** Whether the error, or something it was caused by, carries one of the codes/errnos. */
function hasAny(error: unknown, codes: readonly string[], errnos: readonly number[]): boolean {
    let current: unknown = error;
    // The chain is short; the bound only guards against a cause that points back at itself.
    for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth++) {
        const value = current as { code?: unknown; errno?: unknown };
        if (typeof value.code === "string" && codes.includes(value.code)) return true;
        if (typeof value.errno === "number" && errnos.includes(value.errno)) return true;
        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

/**
 * The messages of the error and of its causes in one string, for the callers that tell a trigger's
 * exception apart by its text: the wrapper's own message is only "Failed query: ...", and the
 * sentence the trigger raised sits in the cause.
 */
export function errorText(error: unknown): string {
    const parts: string[] = [];
    let current: unknown = error;
    for (let depth = 0; depth < 5 && current !== undefined && current !== null; depth++) {
        const message = (current as { message?: unknown }).message;
        parts.push(typeof message === "string" ? message : String(current));
        current = typeof current === "object" ? (current as { cause?: unknown }).cause : undefined;
    }
    return parts.join("\n");
}

/**
 * Whether the error is a unique-constraint violation, on any dialect — the one
 * suite copy (re-exported from db/helpers.ts as in HomeHub). Only uniqueness
 * conflicts are recognized, including errors wrapped by Drizzle: PG 23505,
 * MySQL ER_DUP_ENTRY/1062, SQLite SQLITE_CONSTRAINT_UNIQUE/PRIMARYKEY.
 */
export function isUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const value = error as { code?: string; errno?: number; cause?: unknown };
    return (
        value.code === "23505" ||
        value.code === "ER_DUP_ENTRY" ||
        value.code === "SQLITE_CONSTRAINT_UNIQUE" ||
        value.code === "SQLITE_CONSTRAINT_PRIMARYKEY" ||
        value.errno === 1062 ||
        (value.cause !== error && isUniqueViolation(value.cause))
    );
}

/** Whether the error is a foreign-key violation, on any dialect (1451/1452 are MySQL's). */
export function isForeignKeyViolation(error: unknown): boolean {
    return hasAny(error, ["23503", "SQLITE_CONSTRAINT_FOREIGNKEY"], [1451, 1452]);
}

/** Whether the error is a check-constraint violation, on any dialect (3819 is MySQL's). */
export function isCheckViolation(error: unknown): boolean {
    if (hasAny(error, ["23514", "SQLITE_CONSTRAINT_CHECK"], [3819])) return true;
    return /check constraint failed|violates check constraint/i.test(errorText(error));
}

/**
 * The translation key for what the pedigree triggers raise (a person made their own ancestor, a
 * second row for the same partner, a link across two trees), or null when the error is another
 * one. The triggers raise plain exceptions, so the sentence in the text is what tells them apart.
 */
export function pedigreeErrorKey(
    error: unknown,
): "errors.cycle" | "errors.duplicatePartner" | "errors.crossTree" | null {
    const text = errorText(error);
    if (text.includes("own ancestor") || text.includes("pedigree cycle")) return "errors.cycle";
    if (text.includes("already a partner")) return "errors.duplicatePartner";
    if (text.includes("belongs to another tree")) return "errors.crossTree";
    return null;
}

/**
 * The translation key for what familee.merge_persons(), merge_places() and merge_sources() raise:
 * the markers `merge_self` and `merge_not_found`, and for a person also what the pedigree
 * triggers say while the unions move over to the survivor.
 */
export function mergeErrorKey(error: unknown, kind: "person" | "place" | "source"): string {
    const text = errorText(error);
    if (text.includes("merge_self")) {
        return kind === "person" ? "duplicates.samePerson" : "duplicates.sameRecord";
    }
    if (text.includes("merge_not_found")) {
        return kind === "person" ? "duplicates.notFound" : `${kind}.notFound`;
    }
    if (kind === "person") {
        const pedigree = pedigreeErrorKey(error);
        // A union across two trees cannot come out of a merge inside one tree.
        if (pedigree === "errors.cycle" || pedigree === "errors.duplicatePartner") return pedigree;
    }
    return "errors.generic";
}

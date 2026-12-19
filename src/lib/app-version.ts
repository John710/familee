/**
 * Familee - the version of this archive, and the release it is missing
 *
 * The number is package.json's, read at build time and handed to the application by next.config.ts
 * as FAMILEE_VERSION - the same number the image carries in its tag, so the footer and the update
 * check cannot drift away from the release they belong to. Everything here is pure: the unit tests
 * in tests/app-version.test.ts pin how a tag is read and when a release counts as newer.
 */

import { compareVersions } from "@/lib/release-version";

/** The version of this build (next.config.ts, read from package.json at build time). */
export const APP_VERSION: string = process.env.FAMILEE_VERSION || "0.0.0";

/** The project the releases come from. A fork changes this line and its own name follows. */
export const REPOSITORY = "John710/familee";

export const REPOSITORY_URL = `https://github.com/${REPOSITORY}`;

/** Where a reader reports a problem; the profile menu links to it. */
export const ISSUES_URL = `${REPOSITORY_URL}/issues`;

/** The page of the newest release, which GitHub keeps at this address. */
export const LATEST_RELEASE_URL = `${REPOSITORY_URL}/releases/latest`;

export function isNewer(candidate: string, current: string = APP_VERSION): boolean {
    const order = compareVersions(candidate, current);
    return order !== null && order > 0;
}

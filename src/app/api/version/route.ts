/** Public version endpoint backed by the shared release cache. */
import { NextResponse } from "next/server";
import { APP_VERSION, isNewer } from "@/lib/app-version";
import { fetchLatestReleaseVersion } from "@/lib/release-check";

export const dynamic = "force-dynamic";

export async function GET() {
    const latest = await fetchLatestReleaseVersion();
    return NextResponse.json({
        current: APP_VERSION,
        latest,
        updateAvailable: latest !== null && isNewer(latest, APP_VERSION),
    });
}

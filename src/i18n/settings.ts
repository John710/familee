import { appTimeZone } from "@/lib/age";
import { formats } from "./formats";
export const requestSettings = { formats, timeZone: appTimeZone() };

export async function preferredLocale(headers: Headers): Promise<string | undefined> {
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return undefined;
  const [{ db, schema }, { eq }] = await Promise.all([import("@/db"), import("drizzle-orm")]);
  const [row] = await db
    .select({ locale: schema.users.locale })
    .from(schema.users)
    .where(eq(schema.users.id, session.user.id))
    .limit(1);
  return row?.locale ?? undefined;
}

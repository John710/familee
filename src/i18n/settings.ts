import { appTimeZone } from "@/lib/age";
import { formats } from "./formats";
export const requestSettings = { formats, timeZone: appTimeZone() };

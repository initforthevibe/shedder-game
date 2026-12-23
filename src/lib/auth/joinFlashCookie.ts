import { cookies } from "next/headers";
import {
  JOIN_FLASH_COOKIE,
  decodeJoinFlash,
  encodeJoinFlash,
  joinFlashCookieOptions,
  type JoinFlash,
} from "./joinFlash";

const production = () => process.env.NODE_ENV === "production";

/** Remembers the email and player name for the next /join page (10 minutes). Server actions only. */
export async function setJoinFlash(data: JoinFlash): Promise<void> {
  (await cookies()).set(JOIN_FLASH_COOKIE, encodeJoinFlash(data), joinFlashCookieOptions(production()));
}

/** Server actions only (a page cannot change cookies). */
export async function clearJoinFlash(): Promise<void> {
  (await cookies()).set(JOIN_FLASH_COOKIE, "", joinFlashCookieOptions(production(), 0));
}

/** The remembered values, or null when missing, expired or malformed. */
export async function readJoinFlash(): Promise<JoinFlash | null> {
  return decodeJoinFlash((await cookies()).get(JOIN_FLASH_COOKIE)?.value);
}

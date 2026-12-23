// What /join remembers between a form post and the next page (DEV-564): the email and the chosen
// player name, in a short-lived cookie, never in the URL (request logs, history and referrers).
// Pure: no Next, React or Supabase imports. The cookie wrapper is `joinFlashCookie.ts`.

export const JOIN_FLASH_COOKIE = "join_flash";
export const JOIN_FLASH_TTL_SECONDS = 600;

/** The longest player name the form accepts (matches the actions' own check). */
export const JOIN_NAME_MAX = 24;
export const JOIN_EMAIL_MAX = 254;
const RAW_MAX = 700;

export interface JoinFlash {
  email: string;
  name: string;
}

/** httpOnly, lax, only sent to /join, secure outside development. `maxAge` 0 clears it. */
export function joinFlashCookieOptions(production: boolean, maxAge = JOIN_FLASH_TTL_SECONDS) {
  return { httpOnly: true, secure: production, sameSite: "lax" as const, path: "/join", maxAge };
}

/**
 * The value to store. Values are cut to their limits so an oversized post cannot make a cookie the
 * decoder would refuse; the actions validate the real values before using them.
 */
export function encodeJoinFlash(data: JoinFlash): string {
  return encodeURIComponent(
    JSON.stringify({ e: data.email.slice(0, JOIN_EMAIL_MAX), n: data.name.slice(0, JOIN_NAME_MAX) }),
  );
}

/**
 * The stored values, or null for a missing, malformed or odd cookie (never throws). The email is
 * not required to be valid: a typo is exactly what gets put back in the form after a "bad email"
 * error. It is only ever rendered as text or a form value, never used for a send from here.
 */
export function decodeJoinFlash(raw: unknown): JoinFlash | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > RAW_MAX) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { e, n } = parsed as { e?: unknown; n?: unknown };
    if (typeof e !== "string" || typeof n !== "string") return null;
    if (e.length > JOIN_EMAIL_MAX || n.length > JOIN_NAME_MAX) return null;
    return { email: e, name: n };
  } catch {
    return null;
  }
}

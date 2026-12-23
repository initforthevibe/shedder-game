// Fixed list of error codes the account actions put in the query string, and the message
// each one shows. The page only ever renders text from this list, so a crafted
// /account?error=... link cannot put its own words on screen, and raw database error text
// never reaches the URL. Pure module.

export const ACCOUNT_ERRORS = {
  name_length: "Name must be 1-24 characters",
  name_not_allowed: "That name is not allowed. Pick another.",
  invalid_avatar: "Invalid avatar choice",
  avatar_locked: "That character is not unlocked yet",
  avatars_not_live: "New avatars are not switched on yet - try again in a few minutes",
  save_failed: "Could not save. Try again in a minute.",
  password_short: "Use a password of at least 8 characters",
  password_long: "That password is too long. Keep it under 72 characters.",
  password_weak: "Pick a different password: that one is too weak or the same as before",
  password_failed: "Could not save the password. Try again in a minute.",
} as const;

export type AccountErrorCode = keyof typeof ACCOUNT_ERRORS;

/** The message for a known code, or null for anything else (unknown, array, undefined). */
export function accountErrorMessage(code: unknown): string | null {
  if (typeof code !== "string") return null;
  if (!Object.prototype.hasOwnProperty.call(ACCOUNT_ERRORS, code)) return null;
  return ACCOUNT_ERRORS[code as AccountErrorCode];
}

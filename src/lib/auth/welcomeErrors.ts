// Fixed list of error codes the welcome actions put in the query string, and the message
// each one shows. The page only ever renders text from this list, so a crafted
// /welcome?error=... link cannot put its own words on screen. Pure module.

export const WELCOME_ERRORS = {
  invalid_avatar: "Pick one of the characters",
  avatar_locked: "That character is not unlocked yet",
  avatars_not_live: "New characters are not switched on yet - try again in a few minutes",
  save_failed: "Could not save your character. Try again",
} as const;

export type WelcomeErrorCode = keyof typeof WELCOME_ERRORS;

/** The message for a known code, or null for anything else (unknown, array, undefined). */
export function welcomeErrorMessage(code: unknown): string | null {
  if (typeof code !== "string") return null;
  if (!Object.prototype.hasOwnProperty.call(WELCOME_ERRORS, code)) return null;
  return WELCOME_ERRORS[code as WelcomeErrorCode];
}

// Fixed list of error codes the join and login actions put in the query string, and the
// message each one shows. The pages only ever render text from this list, so a crafted
// /join?error=... or /login?error=... link cannot put its own words on screen. Pure module.
import { COOLDOWN_MESSAGE } from "./magicLink";

export const AUTH_ERRORS = {
  name_length: "Pick a player name of 1 to 24 characters",
  name_not_allowed: "That player name is not allowed. Pick another.",
  bad_email: "Enter a real email",
  cooldown: COOLDOWN_MESSAGE,
  send_failed: "Could not send the link. Try again in a minute.",
  missing_token: "That link is missing its token - request a new one",
  link_expired: "Link expired or already used - request a new one",
  password_short: "Use a password of at least 8 characters",
  password_long: "That password is too long. Keep it under 72 characters.",
  bad_login: "Wrong email or password",
  not_confirmed: "Confirm your email first: tap the link we sent you",
  too_many_tries: "Too many tries. Wait a few minutes, or email yourself a link.",
  sign_in_failed: "Could not sign you in. Try again in a minute.",
  reset_failed: "Could not send the reset link. Try again in a minute.",
  passkey_failed: "That passkey did not work. Try again, or use your email.",
  code_expired: "That code step timed out. Ask for a new code.",
  code_shape: "Enter the 6-digit code from the email",
  bad_code: "That code is wrong or expired. Check it, or ask for a new one.",
  code_too_many: "Too many tries. Wait a few minutes, then ask for a new code.",
  sign_in_again: "For your safety, sign in again to change your password.",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERRORS;

/** The message for a known code, or null for anything else (unknown, array, undefined). */
export function authErrorMessage(code: unknown): string | null {
  if (typeof code !== "string") return null;
  if (!Object.prototype.hasOwnProperty.call(AUTH_ERRORS, code)) return null;
  return AUTH_ERRORS[code as AuthErrorCode];
}

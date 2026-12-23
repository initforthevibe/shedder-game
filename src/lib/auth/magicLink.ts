import { safeNextPath } from "./nextPath";

// Shared by the sign-in and sign-up server actions.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const COOLDOWN_MESSAGE =
  "A link was probably already sent. Check your inbox (and spam), or retry in a minute.";

/** GoTrue's per-email cooldown usually means an earlier request already succeeded. */
export function isCooldownError(message: string): boolean {
  return /only request this after/i.test(message);
}

/**
 * Where the emailed link lands. `next` is validated and always present (even for the
 * default), so one email template can append the token to a single, fixed query form.
 */
export function confirmRedirectUrl(next: string): string {
  const safe = safeNextPath(next);
  return `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent(safe)}`;
}

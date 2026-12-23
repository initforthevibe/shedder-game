// Validation for the `next` return path that travels through sign-in email links.
// Pure functions only: no Next, React or Supabase imports.

export const DEFAULT_NEXT = "/play";

const MAX_LENGTH = 200;

// Routes a return path must never point at. Sending a signed-in player back into the
// sign-in or onboarding flow would loop, and /api is not a page.
const BLOCKED_PREFIXES = ["/auth", "/login", "/join", "/welcome", "/api"];

// Anything outside printable ASCII (0x20-0x7E) is refused: control characters, U+2028
// and non-Latin1 text all make a redirect Location header throw.
function hasNonPrintableAscii(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code > 0x7e) return true;
  }
  return false;
}

/**
 * Returns `value` only when it is a safe same-origin path; otherwise DEFAULT_NEXT.
 * Rejects protocol-relative `//` (anywhere), backslashes, non-printable-ASCII characters,
 * over-long values and the auth/onboarding routes.
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_NEXT;
  if (value.length > MAX_LENGTH) return DEFAULT_NEXT;
  if (!value.startsWith("/") || value.startsWith("//")) return DEFAULT_NEXT;
  if (value.includes("\\") || value.includes("//")) return DEFAULT_NEXT;
  if (hasNonPrintableAscii(value)) return DEFAULT_NEXT;
  if (BLOCKED_PREFIXES.some((prefix) => value.startsWith(prefix))) return DEFAULT_NEXT;
  return value;
}

/**
 * Appends `next=<encoded>` to `path` only when `next` is a non-default safe path.
 * Uses `&` when `path` already has a query string, `?` otherwise.
 */
export function withNext(path: string, next: string): string {
  const safe = safeNextPath(next);
  if (safe === DEFAULT_NEXT) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}next=${encodeURIComponent(safe)}`;
}

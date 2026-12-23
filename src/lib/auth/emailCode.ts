// The emailed six-digit sign-in code (DEV-562). Pure: no Next, React or Supabase imports.
// The code is a secret: it is never put in a URL, a log line or an analytics event.

export const CODE_LENGTH = 6;

/** Code-entry limit: tries per email per window (see `codeAttemptPlan`). */
export const CODE_TRIES = 5;
export const CODE_WINDOW_SECONDS = 900;

/**
 * The six digits the player typed, or null when it is not exactly six ASCII digits once spaces are
 * removed (people paste "123 456"). Checked before any network call.
 */
export function parseEmailCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.replace(/\s+/g, "");
  return /^[0-9]{6}$/.test(code) ? code : null;
}

/** One fixed-window counter for the Postgres limiter. */
export interface LimitStep {
  key: string;
  limit: number;
  windowSeconds: number;
}

/**
 * The counters a code entry goes through, in order. The limiter has no read-only call, so every
 * entry counts, not only wrong ones: a right code ends the attempts anyway. The per-email total
 * (any address) is what stops guessing spread over many addresses; hitting it pauses code entry
 * only, the emailed link and the password still work, so the owner is never shut out. Own keys,
 * separate from the link and password limits.
 */
export function codeAttemptPlan(email: string, ip: string): LimitStep[] {
  const key = email.trim().toLowerCase();
  return [
    { key: `code-ip:${ip}`, limit: 30, windowSeconds: 300 },
    { key: `code-total:${key}`, limit: CODE_TRIES, windowSeconds: CODE_WINDOW_SECONDS },
  ];
}

// The code step remembers the email (and the join display name) in a short-lived cookie, never in
// the URL: personal data in a URL ends up in request logs, history and referrers.
export const CODE_STEP_COOKIE = "code_step";
export const CODE_STEP_TTL_SECONDS = 600;

export type CodeStepPage = "login" | "join";

export interface CodeStepData {
  email: string;
  name: string;
}

/** Cookie options: httpOnly, lax, scoped to the page it belongs to, secure outside development. */
export function codeStepCookieOptions(page: CodeStepPage, production: boolean, maxAge = CODE_STEP_TTL_SECONDS) {
  return { httpOnly: true, secure: production, sameSite: "lax" as const, path: `/${page}`, maxAge };
}

export function encodeCodeStep(data: CodeStepData): string {
  return encodeURIComponent(JSON.stringify({ e: data.email, n: data.name }));
}

/** The stored step, or null for a missing, malformed or odd value (never throws). */
export function decodeCodeStep(raw: unknown): CodeStepData | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 600) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { e, n } = parsed as { e?: unknown; n?: unknown };
    if (typeof e !== "string" || typeof n !== "string") return null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254 || n.length > 24) return null;
    return { email: e, name: n };
  } catch {
    return null;
  }
}

/** The `error` code the page shows for a failed verify (messages live in authErrors.ts). */
export function codeErrorFor(error: { status?: number } | null | undefined): "bad_code" | "code_too_many" | "sign_in_failed" {
  const status = error?.status;
  if (status === 429) return "code_too_many";
  // GoTrue answers an expired or wrong code with 403 (otp_expired) or 400/422; a server or network
  // failure has no such status and must not read as "wrong code".
  if (status === 400 || status === 401 || status === 403 || status === 422) return "bad_code";
  return "sign_in_failed";
}

// Referral codes (DEV-589): the short random code that rides in every invite link (?ref=<code>) so
// we can count how many people a player brought. Pure: no Next, React or Supabase imports. The
// code is random, not derived from the profile id, name or email; the table holding it is
// server-only (migration 0031). The cookie wrapper and the database parts are `referralServer.ts`.

/** Crockford base32 in lower case: 32 symbols, so one random byte & 31 is unbiased; no i, l, o, u. */
export const REF_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
export const REF_CODE_LENGTH = 10;
export const REF_PARAM = "ref";
export const REF_COOKIE = "ref";
export const REF_COOKIE_TTL_SECONDS = 30 * 24 * 60 * 60;

const REF_PATTERN = new RegExp(`^[${REF_ALPHABET}]{${REF_CODE_LENGTH}}$`);

/** A new code from `REF_CODE_LENGTH` random bytes (pass crypto.getRandomValues output). */
export function generateRefCode(randomBytes: ArrayLike<number>): string {
  if (randomBytes.length < REF_CODE_LENGTH) throw new Error("referral code needs more random bytes");
  let code = "";
  for (let i = 0; i < REF_CODE_LENGTH; i++) code += REF_ALPHABET[randomBytes[i] & 31];
  return code;
}

/** The code in its canonical (lower case) form, or null for anything that is not exactly a code. Never throws. */
export function parseRefCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase();
  return REF_PATTERN.test(code) ? code : null;
}

/** httpOnly, lax, the whole site, thirty days, secure outside development. `maxAge` 0 clears it. */
export function refCookieOptions(production: boolean, maxAge = REF_COOKIE_TTL_SECONDS) {
  return { httpOnly: true, secure: production, sameSite: "lax" as const, path: "/", maxAge };
}

/** The value to store, or null when `code` is not a code (nothing else is ever stored). */
export function encodeRefCookie(code: unknown): string | null {
  return parseRefCode(code);
}

/** The stored code, or null for a missing, odd or tampered cookie. Never throws. */
export function decodeRefCookie(raw: unknown): string | null {
  return parseRefCode(raw);
}

/** Adds `ref=<code>` to a link (path or full URL) as its only extra parameter; unchanged without a valid code. */
export function withRef(link: string, code: string | null | undefined): string {
  const ref = parseRefCode(code);
  if (!ref) return link;
  const [base, hash] = link.split("#", 2);
  const joined = `${base}${base.includes("?") ? "&" : "?"}${REF_PARAM}=${ref}`;
  return hash === undefined ? joined : `${joined}#${hash}`;
}

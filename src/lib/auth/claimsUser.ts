/**
 * Who is calling, from the verified claims of a session JWT (`supabase.auth.getClaims()`), without a
 * round trip to the Supabase Auth server. The project signs JWTs with asymmetric keys (ES256), so
 * `getClaims` verifies the signature locally against the cached JWKS and only calls the Auth server
 * when a refresh is due. Pure: no Next or Supabase imports.
 *
 * Trade-off: a session revoked on the server (sign-out everywhere, a deleted account) is still
 * accepted until its access token expires (about an hour). Use this only for routes that act on
 * the caller's own game moves; anything about the account itself keeps `getUser()`.
 */
export interface ClaimsResult {
  data: { claims?: { sub?: unknown; role?: unknown } | null } | null;
  error?: unknown;
}

/** The player id of a verified, signed-in session, or null (signed out, anon key only, malformed). */
export function userIdFromClaims(result: ClaimsResult | null | undefined): { id: string } | null {
  if (!result || result.error || !result.data) return null;
  const claims = result.data.claims;
  if (!claims || typeof claims.sub !== "string" || claims.sub.length === 0) return null;
  if (claims.role !== "authenticated") return null;
  return { id: claims.sub };
}

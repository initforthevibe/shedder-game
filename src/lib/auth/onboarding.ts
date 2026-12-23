// Where a player lands right after signing in. Pure: no Next, React or Supabase imports.
import { safeNextPath, withNext } from "./nextPath";

export interface AfterSignInInput {
  /** profiles.onboarded_at; null/undefined means the player has not finished the welcome steps. */
  onboardedAt: string | null | undefined;
  /** True when the onboarded_at read failed (missing column, no profile row, network). */
  lookupFailed: boolean;
  /** Untrusted return path from the sign-in form; validated here. */
  next: unknown;
}

/**
 * New players go to /welcome (carrying their destination along); everyone else goes
 * to their destination. A failed lookup counts as onboarded so sign-in never breaks.
 */
export function afterSignInPath({ onboardedAt, lookupFailed, next }: AfterSignInInput): string {
  const safeNext = safeNextPath(next);
  if (!lookupFailed && (onboardedAt === null || onboardedAt === undefined)) {
    return withNext("/welcome", safeNext);
  }
  return safeNext;
}

/** Query parameter that tells /welcome the player has just confirmed their sign-up link. */
export const JOINED_PARAM = "joined";

/**
 * Adds the "just joined" marker to a /welcome path so the page can report the sign-up once.
 * Any other destination is returned unchanged.
 */
export function markJoined(path: string): string {
  if (path !== "/welcome" && !path.startsWith("/welcome?")) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${JOINED_PARAM}=1`;
}

/** Query parameter that tells the next page the player has just finished the welcome steps. */
export const WELCOMED_PARAM = "welcomed";

/** Adds the "just finished onboarding" marker to a destination (before any hash). */
export function markWelcomed(path: string): string {
  const [base, hash] = path.split("#", 2);
  const marked = `${base}${base.includes("?") ? "&" : "?"}${WELCOMED_PARAM}=1`;
  return hash === undefined ? marked : `${marked}#${hash}`;
}

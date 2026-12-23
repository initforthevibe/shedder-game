import { LEVEL_COUNT } from "./levels";
import { bestStarOf, type BestStar, type JourneyProgress } from "./progress";

/**
 * The server's sanity rules for a pushed journey map (DEV-595, spec "Data and trust"). Journey games
 * run on the device, so the server cannot verify a win; it only refuses what cannot happen in honest
 * play, and it silently ignores (never rewrites, never reports) what it refuses. Pure: no clock, no
 * database.
 *
 * Rules, applied per pushed entry against the stored state:
 *  1. integers only: a level 1 to 11 and a star 1 to 3, anything else is ignored;
 *  2. stars only go up: a star at or below the stored one changes nothing (the stored maximum is kept);
 *  3. a level needs the level before it beaten (stored, or accepted earlier in the same push);
 *  4. star s needs star s-1: a push that lifts a level from b to s is accepted one star at a time, so
 *     it cannot skip a step, and every step counts as one recorded level-star for rule 5;
 *  5. burst limit: when the account has rows written within the last BURST_WINDOW_MS, a push may
 *     record at most MAX_BURST minus that many new level-stars. The server cannot see when each win
 *     happened (the device does not send times), so it limits how fast the account may grow instead.
 *     A push when nothing was written for a minute (a first sync, or a phone that was offline) is a
 *     catch-up and is not limited by this rule, because honest players do push whole maps.
 */
export const MAX_BURST = 10;
export const BURST_WINDOW_MS = 60_000;
/** Pushed keys beyond this make the body malformed (there are eleven levels). */
export const MAX_PUSHED_KEYS = 50;

export interface StoredLevel {
  star: BestStar;
  /** When the row was last raised, epoch milliseconds. */
  updatedAt: number;
}
export type StoredProgress = Record<number, StoredLevel>;

export interface Accepted {
  level: number;
  /** The new best star after this push. */
  star: 1 | 2 | 3;
  /** True when the level had no row before. */
  firstWin: boolean;
}

/**
 * The body of POST /api/journey/progress: `{ progress: { "<level>": <star> } }`. Null when the body is
 * not that shape (the route answers 400). Entries that are out of range are dropped here without a
 * word; the rest become level to star numbers for `applyPush`.
 */
export function parsePush(body: unknown): Record<number, number> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const progress = (body as Record<string, unknown>).progress;
  if (typeof progress !== "object" || progress === null || Array.isArray(progress)) return null;
  const entries = Object.entries(progress as Record<string, unknown>);
  if (entries.length > MAX_PUSHED_KEYS) return null;
  const out: Record<number, number> = {};
  for (const [key, value] of entries) {
    if (!/^[1-9]\d?$/.test(key)) continue;
    const level = Number(key);
    if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT) continue;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 3) continue;
    out[level] = value;
  }
  return out;
}

/** The stored map as plain best stars. */
export function starsOf(stored: StoredProgress): JourneyProgress {
  const out: JourneyProgress = {};
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const row = stored[level];
    if (row && row.star > 0) out[level] = row.star;
  }
  return out;
}

/** How many new level-stars a push may record right now (rule 5). Infinity for a catch-up. */
export function burstBudget(stored: StoredProgress, now: number): number {
  let recent = 0;
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const row = stored[level];
    // A row written in the future (clock skew) counts as recent.
    if (row && now - row.updatedAt < BURST_WINDOW_MS) recent += 1;
  }
  return recent === 0 ? Infinity : Math.max(0, MAX_BURST - recent);
}

/**
 * Applies a push to the stored state. `merged` is what the account holds afterwards (always at least
 * the stored map, never lower anywhere); `accepted` lists the rows to write. Entries that fail a rule
 * are skipped, never reported.
 */
export function applyPush(
  stored: StoredProgress,
  pushed: Record<number, number>,
  now: number,
): { accepted: Accepted[]; merged: JourneyProgress } {
  const merged = starsOf(stored);
  const accepted: Accepted[] = [];
  let budget = burstBudget(stored, now);
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const want = pushed[level];
    if (want === undefined || !Number.isInteger(want) || want < 1 || want > 3) continue;
    const best = bestStarOf(merged, level);
    if (want <= best) continue;
    if (level > 1 && bestStarOf(merged, level - 1) < 1) continue;
    const steps = Math.min(want - best, budget);
    if (steps <= 0) continue;
    budget -= steps;
    const star = (best + steps) as 1 | 2 | 3;
    merged[level] = star;
    accepted.push({ level, star, firstWin: best === 0 });
  }
  return { accepted, merged };
}

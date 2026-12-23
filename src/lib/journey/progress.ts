import { LEVEL_COUNT, LEVELS, levelById } from "./levels";
import type { Star } from "./difficulty";

/**
 * Journey progress, local first (spec "Data and trust"): regular scores from 0 to 3, or a positive boss clear marker.
 * A level that is not in the map has 0 stars (not beaten). Stored under `shithead.journey`.
 * Everything here is pure: no storage, no clock.
 */
export type BestStar = 0 | 1 | 2 | 3;
export type JourneyProgress = Record<number, BestStar>;

export const JOURNEY_STORAGE_KEY = "shithead.journey";

export const bestStarOf = (progress: JourneyProgress, level: number): BestStar => progress[level] ?? 0;

/** Level 1 is always open; level n opens once level n-1 has been cleared. */
export function isUnlocked(level: number, progress: JourneyProgress): boolean {
  if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT) return false;
  return level === 1 || bestStarOf(progress, level - 1) >= 1;
}

/**
 * A win at a level and star. Returns a new map; the same map when the win changes nothing: a locked
 * level, a star that is not 1 to 3, or a score at or below the best one. A clean first win can earn all three stars.
 */
export function recordWin(progress: JourneyProgress, level: number, star: number): JourneyProgress {
  if (!isUnlocked(level, progress)) return progress;
  if (star !== 1 && star !== 2 && star !== 3) return progress;
  if (levelById(level)?.boss) star = 1;
  const best = bestStarOf(progress, level);
  if (star <= best) return progress;
  return { ...progress, [level]: star as Star };
}

// Keep the existing wire format. A positive boss value means cleared, even
// for legacy saves where the player beat that boss on a higher difficulty.
const ranked = LEVELS.filter(level => !level.boss);
export const MAX_STARS = ranked.length * 3;

export function totalStars(progress: JourneyProgress): number {
  return ranked.reduce((total, level) => total + bestStarOf(progress, level.id), 0);
}

export function fullyCompleted(progress: JourneyProgress): boolean {
  return LEVELS.every(level => bestStarOf(progress, level.id) >= (level.boss ? 1 : 3));
}

// Rewards (spec "The ladder") -------------------------------------------------

export const LEGENDARY_REWARDS = [
  { id: "legendary-card-shark", level: 8 },
  { id: "legendary-the-reaper", level: 9 },
  { id: "legendary-lord-shithead", level: 11 },
] as const;
export const MYTHIC_REWARD = "mythic-golden-goose" as const;
export const JOURNEY_BADGES = [
  "journey-first-steps", // beat level 1
  "journey-halfway-there", // beat level 5
  "journey-roads-end", // beat the last level (the king, level 11)
  "journey-hard-mode", // first level at star 2
  "journey-perfectionist", // first level at star 3
  "journey-gold-standard", // 15 stars and all six boss clears
] as const;

export type JourneyRewardId =
  | (typeof LEGENDARY_REWARDS)[number]["id"]
  | typeof MYTHIC_REWARD
  | (typeof JOURNEY_BADGES)[number];

/**
 * Every reward the progress has earned, in ladder order (badges, legendary, mythic). Derived, never
 * granted: a pure function of the map, like the achievements.
 */
export function unlockedRewards(progress: JourneyProgress): JourneyRewardId[] {
  const stars = (level: number) => bestStarOf(progress, level);
  // Preserve badges already earned from pre-update boss ratings.
  const any = (atLeast: number) => Array.from({ length: LEVEL_COUNT }, (_, i) => stars(i + 1)).some((s) => s >= atLeast);
  const complete = fullyCompleted(progress);
  const out: JourneyRewardId[] = [];
  if (stars(1) >= 1) out.push("journey-first-steps");
  if (stars(5) >= 1) out.push("journey-halfway-there");
  if (stars(LEVEL_COUNT) >= 1) out.push("journey-roads-end");
  if (any(2)) out.push("journey-hard-mode");
  if (any(3)) out.push("journey-perfectionist");
  if (complete) out.push("journey-gold-standard");
  for (const r of LEGENDARY_REWARDS) if (stars(r.level) >= 1) out.push(r.id);
  if (complete) out.push(MYTHIC_REWARD);
  return out;
}

// Storage --------------------------------------------------------------------

/**
 * Reads stored progress and never throws. Accepts the JSON text, the parsed value, or a bare
 * level-to-star map; anything else gives an empty map. Garbage entries are dropped: a key that is
 * not a level 1 to 11, a star that is not 0 to 3. An entry for a level whose previous level is not
 * beaten is dropped too (a level only opens after the one before it, so such a map was tampered
 * with), and so is everything after it.
 */
export function parseProgress(raw: unknown): JourneyProgress {
  try {
    let value: unknown = raw;
    if (typeof value === "string") value = JSON.parse(value);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    const rec = value as Record<string, unknown>;
    const map = (typeof rec.stars === "object" && rec.stars !== null && !Array.isArray(rec.stars) ? rec.stars : rec) as Record<
      string,
      unknown
    >;
    const out: JourneyProgress = {};
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      if (!Object.prototype.hasOwnProperty.call(map, String(level))) break;
      const star = map[String(level)];
      if (star !== 0 && star !== 1 && star !== 2 && star !== 3) break;
      if (star === 0) break;
      if (!isUnlocked(level, out)) break;
      out[level] = star;
    }
    return out;
  } catch {
    return {};
  }
}

/** The text stored under `shithead.journey`. */
export function serializeProgress(progress: JourneyProgress): string {
  const stars: Record<string, BestStar> = {};
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const star = bestStarOf(progress, level);
    if (star > 0) stars[String(level)] = star;
  }
  return JSON.stringify({ v: 1, stars });
}

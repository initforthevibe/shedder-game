import { DIFFICULTY_KEYS, ZERO_DIFFICULTY, type BotDifficulty } from "@/lib/game/botDifficulty";
import { LEVEL_COUNT, type JourneyLevel } from "./levels";
import { formatOf } from "./format";

export { DIFFICULTY_KEYS, ZERO_DIFFICULTY, type BotDifficulty };

export type Star = 1 | 2 | 3;
export const STARS: readonly Star[] = [1, 2, 3];

/**
 * The bot dials of one (level, star), by a formula so that level and star both raise every dial.
 *
 *   t    = clamp(STAR_BASE[star] + LEVEL_WEIGHT * (level - 1) / (LEVEL_COUNT - 1), 0, 1)
 *   dial = round2(CEILING[dial] * t ^ CURVE)
 *
 * Level 1 at star 1 has t = 0, so every dial is 0 and the bots play exactly like today's practice
 * bots. The last level at star 3 has t = 1, so every dial sits at its ceiling. A star is worth more than
 * a whole climb through the levels (STAR_BASE steps are larger than LEVEL_WEIGHT), so a higher star
 * is always harder than any lower star of the same level. The constants were tuned with the
 * headless harness (simulate.ts, harness.ts); the table is in
 * docs/superpowers/specs/2026-11-19-journey-engine-notes.md.
 */
export const STAR_BASE: Record<Star, number> = { 1: 0, 2: 0.55, 3: 0.85 };
export const LEVEL_WEIGHT = 0.15;
export const CURVE = 1;

/** What each dial reaches at the hardest point (the last level, star 3). */
export const CEILING: BotDifficulty = {
  focusOnHuman: 1,
  jokerCounterRate: 1,
  reverseToFeed: 1,
  holdJokers: 1,
  avoidFeeding: 1,
  // The duel skills stay off at every standard level, so the road plays exactly as before.
  swapWell: 0,
  spendBigPile: 0,
  forcePickUp: 0,
  luckyFlip: 0,
  holdPowers: 0,
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** How hard (0 to 1) a level and star are. */
export function hardness(level: number, star: Star): number {
  const levelPart = (Math.min(Math.max(level, 1), LEVEL_COUNT) - 1) / (LEVEL_COUNT - 1);
  return clamp01(STAR_BASE[star] + LEVEL_WEIGHT * levelPart);
}

export function difficultyFor(level: number, star: Star): BotDifficulty {
  const t = Math.pow(hardness(level, star), CURVE);
  const out = { ...ZERO_DIFFICULTY };
  for (const key of DIFFICULTY_KEYS) out[key] = round2(CEILING[key] * t);
  return out;
}

/**
 * Duel dials (DEV-1002: every boss fight is a 1v1). In a duel the human is always next, so the standard
 * dials misfire: `avoidFeeding` spends the bot's high cards on every turn (the measured duels got EASIER per
 * star). A duel bot instead plays like an average human (swaps its best cards face-up, spends a joker or burn
 * on a big pile, answers jokers) and, by level and star, forces the human to pick up when its hand allows it.
 *
 * New games use the base rules. Tune forcing separately from face-down luck.
 */
export const DUEL_FORCE_BASE = 0.4;
export const DUEL_FORCE_SPAN = 0.6;

const BASE_FORCE: Partial<Record<number, number>> = { 5: 0.2, 8: 0.4, 11: 0.65 };

export function duelDifficultyFor(level: number, star: Star): BotDifficulty {
  const base = round2(clamp01(DUEL_FORCE_BASE + DUEL_FORCE_SPAN * hardness(level, star)));
  return {
    ...ZERO_DIFFICULTY,
    // Glitter still spends reserve cards early. Harambe now holds them.
    ...(star === 1 && level === 5 ? { spendEarlyChance: 0.25 } : {}),
    focusOnHuman: 1,
    jokerCounterRate: 1,
    swapWell: 1,
    spendBigPile: 1,
    forcePickUp: star === 1 ? BASE_FORCE[level] ?? base : base,
    holdPowers: 1,
    luckyFlip: base,
  };
}

/** The dials of a level object at a star: duel dials for a duel, the standard formula otherwise. */
export function levelDifficulty(level: Pick<JourneyLevel, "id" | "format">, star: Star): BotDifficulty {
  return formatOf(level).kind === "duel" ? duelDifficultyFor(level.id, star) : difficultyFor(level.id, star);
}

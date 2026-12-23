import { LEVEL_COUNT, levelById, type JourneyLevel, type JourneyLine } from "./levels";
import type { Star } from "./difficulty";
import { bestStarOf, isUnlocked, recordWin, type BestStar, type JourneyProgress, type JourneyRewardId } from "./progress";
import { starsForFinish, placeOf, YOU, youWon } from "./pass";
import { rewardsToReveal } from "./rewards";
import { ZERO_POWER_UPS, totalUsed, type PowerUpCounts } from "./powerUps";

import { unlocks, type Trick } from "./tricks";

export { placeOf, YOU, youWon };

const LOST_LINES: Record<number, string> = {
  2: "So close! One more go?",
  3: "The cards had other plans. Shuffle up and try again.",
  4: "Rough one. The pile gets everybody sooner or later. Again?",
};
const LOST_FALLBACK = "Not this time. Shuffle up and try again.";

/** A boss fight is a 1v1 that only a win passes (DEV-1002): the loss line says so. */
export function bossLostLine(boss: string): string {
  return `Only a win gets past ${boss}. One more go?`;
}

/** A pass without a win (DEV-713): friendly, and a nudge towards the win. */
const PASSED_LINES: Record<number, string> = {
  2: "Second place, and the next level is open. Win it some time for the full bragging rights.",
  3: "Not first, but you dodged the pile. That counts: on to the next level!",
};
const PASSED_FALLBACK = "You dodged the pile. That counts: on to the next level!";

export interface JourneyResult {
  /** Rating for this attempt, independent of difficulty and previous best. */
  earned: BestStar;
  /** The stored score, or a single clear marker for a boss. */
  progressValue: BestStar;
  /** Regular tables require a non-last finish. Bosses require a win. */
  won: boolean;
  /** Passed without finishing first (a soft pass); the screen says "Passed", not "Won". */
  passedOnly: boolean;
  place: number;
  level: JourneyLevel;
  /** Ruleset identifier for compatibility with games saved before outcome scoring. */
  star: Star;
  /** The outro of the level when you finished first, in the bot's voice. */
  outro: JourneyLine | null;
  /** A friendly line for a pass without a win. */
  passedLine: string | null;
  /** A good-natured line when you did not win. */
  lostLine: string | null;
  /** Best star after this game. */
  bestStar: BestStar;
  /** This win raised the best star. */
  improved: boolean;
  /** The first time this level counts as passed (DEV-906): a story beat now waits on the map. */
  firstPass: boolean;
  /** The next level, when it is open and exists (only after a win). */
  nextLevel: number | null;
  /** A retry always starts at the current base difficulty. */
  canRetry: boolean;
  /** Rewards to show on this screen (newly earned and not yet shown on the device). */
  rewards: JourneyRewardId[];
  /** The road is complete: the last level (11) beaten. */
  roadsEnd: boolean;
  /** Permanent Tricks unlocked by a first pass. */
  newTricks: Trick[];
}

/**
 * Everything the result screen shows, from the progress before the game, the finishing order and the
 * rewards this device has already shown. Pure: the caller records the win and the seen rewards.
 */
export function journeyResult(input: {
  level: number;
  star: Star;
  finishedOrder: readonly string[];
  /** Original seat count when the order ends at the human exit. */
  players?: number;
  before: JourneyProgress;
  seen: ReadonlySet<string>;
  /** Tricks used in this attempt, for scoring only. */
  used?: PowerUpCounts;
}): JourneyResult | null {
  const level = levelById(input.level);
  if (!level) return null;
  const first = youWon(input.finishedOrder);
  const assisted = totalUsed(input.used ?? ZERO_POWER_UPS) > 0;
  const earned = level.boss ? 0 : starsForFinish(input.finishedOrder, assisted, input.players ?? level.opponents.length + 1);
  const progressValue = level.boss && first ? 1 : earned;
  const won = progressValue > 0;
  const passedOnly = won && !first;
  const place = placeOf(input.finishedOrder);
  const after = won ? recordWin(input.before, input.level, progressValue) : input.before;
  const bestStar = bestStarOf(after, input.level);
  const next = input.level + 1;
  const nextLevel = won && next <= LEVEL_COUNT && isUnlocked(next, after) ? next : null;
  return {
    earned,
    progressValue,
    won,
    passedOnly,
    place,
    level,
    star: input.star,
    outro: first ? level.outro : null,
    passedLine: passedOnly ? (PASSED_LINES[place] ?? PASSED_FALLBACK) : null,
    lostLine: won ? null : level.boss ? bossLostLine(level.boss) : (LOST_LINES[place] ?? LOST_FALLBACK),
    bestStar,
    improved: won && bestStar > bestStarOf(input.before, input.level),
    firstPass: won && bestStarOf(input.before, input.level) === 0,
    nextLevel,
    canRetry: !won || (!level.boss && bestStar < 3),
    rewards: won ? rewardsToReveal(input.before, after, input.seen) : [],
    roadsEnd: won && input.level === LEVEL_COUNT,
    newTricks: won && !bestStarOf(input.before, input.level) ? unlocks[input.level] ?? [] : [],
  };
}

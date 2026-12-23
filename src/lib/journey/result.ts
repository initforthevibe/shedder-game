import { LEVEL_COUNT, levelById, type JourneyLevel, type JourneyLine } from "./levels";
import type { Star } from "./difficulty";
import { bestStarOf, isUnlocked, recordWin, type BestStar, type JourneyProgress, type JourneyRewardId } from "./progress";
import { levelPassed, placeOf, YOU, youWon } from "./pass";
import { rewardsToReveal } from "./rewards";
import { ZERO_POWER_UPS, powerUpsToReveal, type PowerUpCounts } from "./powerUps";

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
  /**
   * The level counts as beaten: a win (first place), or a pass on a soft level (DEV-713, see
   * `levelPassed`). Only then is the result recorded.
   */
  won: boolean;
  /** Passed without finishing first (a soft pass); the screen says "Passed", not "Won". */
  passedOnly: boolean;
  place: number;
  level: JourneyLevel;
  /** The star tier that was played. */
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
  /** Retry key: after a win, the next star to earn (null at star 3 or when this win did not open one); after a loss, the same star. */
  retryStar: Star | null;
  /** Rewards to show on this screen (newly earned and not yet shown on the device). */
  rewards: JourneyRewardId[];
  /** The road is complete: the last level (11) beaten. */
  roadsEnd: boolean;
  /** Power-ups to take out of the inventory (DEV-1165): what was used when the level counts, else nothing. */
  spend: PowerUpCounts;
  /** Power-ups this pass just earned (DEV-1165): only on the first pass of level 3 or 4, else zeros. */
  newPowerUps: PowerUpCounts;
}

/**
 * Everything the result screen shows, from the progress before the game, the finishing order and the
 * rewards this device has already shown. Pure: the caller records the win and the seen rewards.
 */
export function journeyResult(input: {
  level: number;
  star: Star;
  finishedOrder: readonly string[];
  before: JourneyProgress;
  seen: ReadonlySet<string>;
  /** What the game (or the whole series) used; spent only when the level counts. */
  used?: PowerUpCounts;
}): JourneyResult | null {
  const level = levelById(input.level);
  if (!level) return null;
  const first = youWon(input.finishedOrder);
  const won = levelPassed(level, input.star, input.finishedOrder);
  const passedOnly = won && !first;
  const place = placeOf(input.finishedOrder);
  const after = won ? recordWin(input.before, input.level, input.star) : input.before;
  const bestStar = bestStarOf(after, input.level);
  const next = input.level + 1;
  const nextLevel = won && next <= LEVEL_COUNT && isUnlocked(next, after) ? next : null;
  const retryStar: Star | null = won ? (input.star < 3 && bestStar >= input.star ? ((input.star + 1) as Star) : null) : input.star;
  return {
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
    retryStar,
    rewards: won ? rewardsToReveal(input.before, after, input.seen) : [],
    roadsEnd: won && input.level === LEVEL_COUNT,
    newPowerUps: won ? powerUpsToReveal(input.before, after) : { ...ZERO_POWER_UPS },
    spend: won && input.used ? { ...input.used } : { ...ZERO_POWER_UPS },
  };
}

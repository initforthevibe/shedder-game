/**
 * Bot difficulty dials (DEV-593, spec docs/superpowers/specs/2026-11-19-journey-and-rewards-design.md).
 * Every dial is a chance or weight from 0 to 1. The dials never make a bot play an illegal move:
 * they only change which legal move it picks. A dial at 0
 * never rolls the random source and leaves the choice exactly as it was before the dials existed.
 */
export interface BotDifficulty {
  /** Chance to spend a reset, burn or joker early on the introductory boss tables. */
  spendEarlyChance?: number;
  /** Chance a bot aims at the human: nominates them with an Ace, and prefers to play its Ace. */
  focusOnHuman: number;
  /** Chance a bot that can answers a joker thrown by the human with its own joker. */
  jokerCounterRate: number;
  /** Chance a bot plays its reverse card when that sends a bad pile towards the human. */
  reverseToFeed: number;
  /** Chance a bot keeps its joker back until the human is the next one to be hit by it. */
  holdJokers: number;
  /** Chance a bot, when the human acts next, plays its highest plain card instead of its lowest. */
  avoidFeeding: number;
  /**
   * Duel skills (DEV-1002): what an average human does and a plain bot does not. Chance per swap that a
   * bot moves its best hand card face-up before locking in (the human's `swapPlan` habit).
   */
  swapWell: number;
  /** Chance a bot spends a joker or its burn card on a big pile (`BIG_PILE` cards) instead of holding it. */
  spendBigPile: number;
  /** Chance a bot, when the human acts next, plays a card the human cannot answer at all (they must pick up). */
  forcePickUp: number;
  /** Chance a bot flipping a face-down card picks one it can play (it peeks, as a hard computer opponent may). */
  luckyFlip: number;
  /** Chance a bot keeps every power card (not only reset and burn) until it has no plain card to play. */
  holdPowers: number;
}

/** Today's practice bots: every dial off. */
export const ZERO_DIFFICULTY: BotDifficulty = {
  focusOnHuman: 0,
  jokerCounterRate: 0,
  reverseToFeed: 0,
  holdJokers: 0,
  avoidFeeding: 0,
  swapWell: 0,
  spendBigPile: 0,
  forcePickUp: 0,
  luckyFlip: 0,
  holdPowers: 0,
};

export const DIFFICULTY_KEYS = [
  "focusOnHuman",
  "jokerCounterRate",
  "reverseToFeed",
  "holdJokers",
  "avoidFeeding",
  "swapWell",
  "spendBigPile",
  "forcePickUp",
  "luckyFlip",
  "holdPowers",
] as const satisfies readonly (keyof BotDifficulty)[];

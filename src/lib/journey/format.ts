import { jokerCount, powersOf, rulesetProblem, type Rank, type RuleConfig } from "@/engine";
import type { JourneyLevel } from "./levels";

/**
 * Journey formats (DEV-714, spec section 2 of docs/superpowers/specs/2026-11-20-journey-v2-design.md).
 *
 *   standard  one game, 1 to 3 bots, 1 or 2 decks (today's levels: 3 bots, 1 deck)
 *   duel      one game against exactly 1 bot (1v1), often with two decks and many jokers
 *   series    best of 3: the first player to win 2 games takes the level; 1 to 3 bots
 *
 * A level without a `format` is standard with one deck, so the eleven levels of the road play exactly
 * as before. The tournament (spec section 5) is a later piece.
 */
export type FormatKind = "standard" | "duel" | "series";

export interface JourneyFormat {
  kind: FormatKind;
  decks: 1 | 2;
  /** Series only: the number of games at most (first to `winsNeeded`). */
  bestOf?: 3;
}

export const STANDARD_FORMAT: JourneyFormat = { kind: "standard", decks: 1 };

/** The format of a level (standard, one deck, when the level names none). */
export function formatOf(level: Pick<JourneyLevel, "format">): JourneyFormat {
  return level.format ?? STANDARD_FORMAT;
}

/** How many bots a format allows. */
export function opponentRange(kind: FormatKind): { min: number; max: number } {
  return kind === "duel" ? { min: 1, max: 1 } : { min: 1, max: 3 };
}

/**
 * The most jokers the engine deals with these decks (the ruleset's own limit is 8; the engine puts
 * them on top of the decks and deals 9 cards per seat, so the deck always has room).
 */
export const MAX_JOKERS = 8;

/** Why a level's format and opponents do not fit together, or null. Pure; checked by tests. */
export function formatProblem(level: Pick<JourneyLevel, "format" | "opponents" | "base">): string | null {
  const f = formatOf(level);
  const { min, max } = opponentRange(f.kind);
  const n = level.opponents.length;
  if (n < min || n > max) return `${f.kind} needs ${min === max ? min : `${min} to ${max}`} opponents, has ${n}`;
  if (f.decks !== 1 && f.decks !== 2) return `bad deck count ${String(f.decks)}`;
  if (f.kind === "series" && f.bestOf !== 3) return "a series is best of 3";
  if (f.kind !== "series" && f.bestOf !== undefined) return "only a series has bestOf";
  if (jokerCount(level.base) > MAX_JOKERS) return `at most ${MAX_JOKERS} jokers`;
  if (level.base.deckCount !== 1) return "the base ruleset has one deck; the format sets the decks";
  return null;
}

/**
 * The journey's own way to a two-deck table. Rooms and leagues never get one: `buildRoomConfig`
 * (src/lib/game/config.ts) always builds one deck and the server routes keep it so (tests check
 * both, and that only src/lib/journey imports this). The joker count is written out explicitly so
 * a legacy two-per-deck joker switch can never double it. Returns the same object when the deck
 * count already matches, so a one-deck level's ruleset is untouched.
 */
export function withDecks(config: RuleConfig, decks: 1 | 2): RuleConfig {
  if (config.deckCount === decks) return config;
  return { ...config, deckCount: decks, jokers: jokerCount(config) };
}

/**
 * Takes ranks out of every deck (DEV-826: journey level 1 plays without Aces). Journey only, like
 * `withDecks`: rooms and leagues never get a short deck (`customRulesetProblem` refuses the field,
 * `oneDeck` strips it on the start route; tests check both, and that only src/lib/journey imports
 * this). Returns the same object for an empty list. A rank that holds a power in the config cannot
 * be removed (the power would be dead): that throws, so a bad level fails its test, never a game.
 */
export function withoutRanks(config: RuleConfig, ranks: readonly Rank[]): RuleConfig {
  if (ranks.length === 0) return config;
  const problem = rulesetProblem(powersOf(config), jokerCount(config), [...ranks]);
  if (problem) throw new Error(`withoutRanks: ${problem}`);
  return { ...config, removedRanks: [...ranks] };
}

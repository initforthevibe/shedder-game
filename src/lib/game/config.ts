import { basicConfig, rulesetProblem, southAfricanConfig } from "@/engine";
import type { PowerMap, RuleConfig } from "@/engine";

/**
 * Maps a digital prison-rule title (from content/rules.ts PRISON_RULES) to its
 * engine config key. Typed as `keyof RuleConfig["prison"]` so the compiler rejects
 * any value that isn't a real engine prison toggle — otherwise buildRoomConfig's
 * filterToKnownKeys silently drops the mismatched key and the checkbox becomes a
 * no-op (the original slapPenalty/reverseOnPair/shitheadShaming bug). Single source
 * of truth shared by GameConfigControls and CreateLeagueForm.
 */
export const PRISON_RULE_KEY: Record<string, keyof RuleConfig["prison"]> = {
  "Slap the pile": "slap",
  "Reverse on doubles": "reverseOnDoubles",
  "Shithead shaming": "shaming",
  "Stupid tax": "losersTax",
  "No safety net": "noSafetyNet",
  "Tens go low": "tenOnLow",
  "Table lock": "tableLock",
};

export interface RoomConfigInput {
  tableTricks?: boolean;
  preset: "basic" | "sa";
  /** Ignored: card games always use one deck. Kept so old clients that still send 2 are accepted. */
  deckCount?: 1 | 2;
  turnSeconds?: number; // 0 = no turn timer; default 60; max 300
  prison?: Partial<RuleConfig["prison"]>;
  cards?: Partial<RuleConfig["cards"]>;
  /**
   * A custom ruleset: which rank carries which power, and the joker count. Both together or
   * neither; the preset's are used otherwise. Check them with `customRulesetProblem` first: an
   * invalid pair is ignored here (the preset's powers apply), never half-applied.
   */
  powers?: PowerMap;
  jokers?: number;
  /**
   * The saved ruleset's name (display only). Kept only together with a valid custom pair; the
   * caller cleans and checks it (`rulesetNameProblem`).
   */
  name?: string;
}

/** Why a submitted custom ruleset is not allowed, or null (also null when none was submitted). */
export function customRulesetProblem(input: { powers?: unknown; jokers?: unknown; removedRanks?: unknown }): string | null {
  // Taking ranks out of the deck is a journey-only thing (DEV-826): rooms and leagues play the full deck.
  if (input.removedRanks !== undefined) return "removedRanks is not allowed here";
  if (input.powers === undefined && input.jokers === undefined) return null;
  return rulesetProblem(input.powers, input.jokers);
}

export function buildRoomConfig(input: RoomConfigInput): RuleConfig {
  const base = input.preset === "sa" ? southAfricanConfig(1) : basicConfig(1);
  const turnSeconds = Math.min(Math.max(Math.trunc(input.turnSeconds ?? 60), 0), 300);
  const custom =
    (input.powers !== undefined || input.jokers !== undefined) && customRulesetProblem(input) === null
      ? { powers: { ...input.powers }, jokers: input.jokers, ...(input.name ? { name: input.name } : {}) }
      : {};
  return {
    ...base,
    ...custom,
    ...(input.tableTricks === true ? { tableTricks: true } : {}),
    cards: { ...base.cards, ...filterToKnownKeys(base.cards, sanitizeBooleans(input.cards)) },
    prison: { ...base.prison, ...filterToKnownKeys(base.prison, sanitizeBooleans(input.prison)) },
    timers: {
      ...base.timers,
      turnMs: turnSeconds * 1000,
      // engine contract: these must be > 0 or windows become unresolvable / stall
      slapMs: 3000,
      jokerMs: 6000,
      nominationMs: 20000,
      stealMs: 3000,
      swapMs: 0, // no swap deadline — swap ends only when all players lock in (host can force-start)
    },
  };
}

function sanitizeBooleans<T extends Record<string, boolean> | undefined>(o: Partial<T> | undefined): Record<string, boolean> {
  if (!o) return {};
  return Object.fromEntries(
    (Object.entries(o) as [string, unknown][])
      .filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"),
  );
}

function filterToKnownKeys(
  base: object,
  overrides: Record<string, boolean>,
): Record<string, boolean> {
  return Object.fromEntries(
    Object.entries(overrides).filter(([k]) => Object.prototype.hasOwnProperty.call(base, k)),
  );
}

/** A card game seats at most four players. */
export const MAX_PLAYERS = 4;

export const TOO_MANY_PLAYERS_MESSAGE = "This room has more than four players. Create a new room.";

/** The parameter stays so existing callers compile; the cap no longer depends on the config. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function maxPlayers(_config?: RuleConfig): number {
  return MAX_PLAYERS;
}

/**
 * A copy of the config with one full deck; the same object when it already has one. Only overrides
 * deckCount and drops `removedRanks` (journey only, DEV-826), so a stored room ruleset can never
 * deal a short deck.
 */
export function oneDeck(config: RuleConfig): RuleConfig {
  if (config.deckCount === 1 && config.removedRanks === undefined) return config;
  const { removedRanks: _removed, ...rest } = config; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { ...rest, deckCount: 1 };
}

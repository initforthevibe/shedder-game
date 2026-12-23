import type { Rank, RuleConfig } from "./types";

/**
 * Card powers (spec: docs/superpowers/specs/2026-11-15-custom-rulesets-design.md). Each power sits
 * on at most one rank and each rank carries at most one power; the joker is its own card with a
 * fixed rule and only its count is a setting. Everything in the engine asks these helpers what a
 * rank does instead of naming a rank.
 */
export const POWER_IDS = ["reset", "mirror", "under", "burn", "skip", "reverse", "nominate"] as const;
export type PowerId = (typeof POWER_IDS)[number];
export type PowerMap = Partial<Record<PowerId, Rank>>;

/** Ranks a power can sit on (every plain playing card; never the joker). */
export const POWER_RANKS: readonly Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

/** Where each power sits in Standard and Advanced (and where the old fixed switches put it). */
export const DEFAULT_RANK: Record<PowerId, Rank> = {
  reset: "2", mirror: "5", under: "7", burn: "10", skip: "8", reverse: "Q", nominate: "A",
};

/** How many jokers a table may have. */
export const JOKER_COUNTS: readonly number[] = [0, 1, 2, 4, 6, 8];

/** Natural card order for comparisons: 2 lowest, A highest. */
export const NATURAL_VALUE: Record<Exclude<Rank, "JOKER">, number> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10, J: 11, Q: 12, K: 13, A: 14,
};

/** Today's fixed places, used to read rulesets stored before powers could move. */
const LEGACY: { toggle: string; power: PowerId; rank: Rank }[] = [
  { toggle: "mirror5", power: "mirror", rank: "5" },
  { toggle: "under7", power: "under", rank: "7" },
  { toggle: "skip8", power: "skip", rank: "8" },
  { toggle: "reverseQ", power: "reverse", rank: "Q" },
  { toggle: "nominateA", power: "nominate", rank: "A" },
];

/**
 * The table's powers. A ruleset stored before powers could move (old games, rooms and leagues in
 * the database) has no `powers`: it had the 2 reset and the 10 burn always, and switches for the
 * rest, read here from the stored JSON. So old games keep playing exactly as before.
 */
export function powersOf(config: RuleConfig): PowerMap {
  if (config.powers) return config.powers;
  const legacy = config.cards as unknown as Record<string, unknown>;
  const map: PowerMap = { reset: "2", burn: "10" };
  for (const l of LEGACY) if (legacy[l.toggle] === true) map[l.power] = l.rank;
  return map;
}

/** How many jokers are in play (legacy rulesets: two per deck when jokers were on). */
export function jokerCount(config: RuleConfig): number {
  if (typeof config.jokers === "number") return config.jokers;
  const legacy = config.cards as unknown as Record<string, unknown>;
  return legacy.joker === true ? 2 * (config.deckCount ?? 1) : 0;
}

/** The power on this rank, or null (a plain card, or the joker). */
/**
 * Whether table-top play is strict (Table lock). A config that has `tableLock` says so itself. One
 * stored before DEV-579 has only the old `looseTableau` switch: true meant loose, false or missing
 * meant strict (the old default), so existing rooms, games and leagues keep their behaviour. The
 * only reader of the two keys.
 */
export function tableLocked(config: { prison?: { tableLock?: boolean; looseTableau?: boolean } | null }): boolean {
  const p = config.prison;
  if (typeof p?.tableLock === "boolean") return p.tableLock;
  return p?.looseTableau !== true;
}

export function powerOf(rank: Rank, config: RuleConfig): PowerId | null {
  if (rank === "JOKER") return null;
  const map = powersOf(config);
  for (const id of POWER_IDS) if (map[id] === rank) return id;
  return null;
}

/** The rank carrying this power, or null when no rank has it. */
export function rankOf(power: PowerId, config: RuleConfig): Rank | null {
  return powersOf(config)[power] ?? null;
}

/** A card without a power: compared by its natural value; the lowest one held starts the game. */
export function isPlain(rank: Rank, config: RuleConfig): boolean {
  return rank !== "JOKER" && powerOf(rank, config) === null;
}

/** A card that answers an Ace nomination: the reset, mirror and nominate cards, and the joker. */
export function answersNomination(rank: Rank, config: RuleConfig): boolean {
  if (rank === "JOKER") return jokerCount(config) > 0;
  const p = powerOf(rank, config);
  return p === "reset" || p === "mirror" || p === "nominate";
}

/** The rank's natural value (2 lowest, A highest); the joker has none. */
export function naturalValue(rank: Rank): number {
  return rank === "JOKER" ? 0 : NATURAL_VALUE[rank];
}

/**
 * Why a power map or joker count is not allowed, or null when it is fine: every power on a real
 * rank (never the joker), no rank carrying two powers, a joker count from JOKER_COUNTS.
 */
export function rulesetProblem(powers: unknown, jokers: unknown, removedRanks?: unknown): string | null {
  if (typeof powers !== "object" || powers === null || Array.isArray(powers)) return "powers must be an object";
  const seen = new Set<string>();
  for (const [id, rank] of Object.entries(powers as Record<string, unknown>)) {
    if (!(POWER_IDS as readonly string[]).includes(id)) return `unknown power: ${id}`;
    if (typeof rank !== "string" || !(POWER_RANKS as readonly string[]).includes(rank)) return `bad rank for ${id}`;
    if (seen.has(rank)) return `two powers on ${rank}`;
    seen.add(rank);
  }
  if (typeof jokers !== "number" || !JOKER_COUNTS.includes(jokers)) return "bad joker count";
  if (removedRanks !== undefined) {
    if (!Array.isArray(removedRanks)) return "removedRanks must be a list";
    for (const r of removedRanks) {
      if (typeof r !== "string" || !(POWER_RANKS as readonly string[]).includes(r)) return "bad removed rank";
      if (seen.has(r)) return `${r} holds a power and cannot be removed`;
    }
    if (new Set(removedRanks).size !== removedRanks.length) return "removed rank listed twice";
  }
  return null;
}

/**
 * Whether a ruleset has the Advanced extras (skip, reverse, nominate and jokers), on any rank. Used
 * where old code told the two fixed rulesets apart ("basic" / "sa" labels until the setup screen
 * names Standard / Advanced / Custom).
 */
export function hasAdvancedPowers(config: RuleConfig): boolean {
  const p = powersOf(config);
  return p.skip !== undefined && p.reverse !== undefined && p.nominate !== undefined && jokerCount(config) > 0;
}

import { jokerCount, type GameEvent, type PowerUpGrant } from "@/engine";
import type { Star } from "./difficulty";
import type { JourneyLevel } from "./levels";
import { bestStarOf, type JourneyProgress } from "./progress";

/**
 * Journey power-ups (spec: journey power-ups, DEV-1165). Pure rules only: no storage, no React.
 *
 * Earned power-ups come from passed levels (a level passed = best star >= 1). Spent counts are
 * what the player brought into games; inventory is earned minus spent, never below 0.
 */
export type PowerUpKind = "blockers" | "draws" | "startJokers";
export type PowerUpCounts = Record<PowerUpKind, number> & { otherUses?: number };

export const ZERO_POWER_UPS: PowerUpCounts = { blockers: 0, draws: 0, startJokers: 0 };

const KINDS: readonly PowerUpKind[] = ["blockers", "draws", "startJokers"];

const passed = (progress: JourneyProgress, level: number) => bestStarOf(progress, level) >= 1;

/** What the progress has earned: level 3 gives 2 Extra Draws; level 4 gives 1 Joker Blocker and 1 Starting Joker. */
export function earnedPowerUps(progress: JourneyProgress): PowerUpCounts {
  return {
    blockers: passed(progress, 4) ? 1 : 0,
    draws: passed(progress, 3) ? 2 : 0,
    startJokers: passed(progress, 4) ? 1 : 0,
  };
}

/** What a pass just earned: earned(after) minus earned(before), per kind, never below 0. Earned only changes on a first pass. */
export function powerUpsToReveal(before: JourneyProgress, after: JourneyProgress): PowerUpCounts {
  const was = earnedPowerUps(before);
  const now = earnedPowerUps(after);
  return {
    blockers: Math.max(0, now.blockers - was.blockers),
    draws: Math.max(0, now.draws - was.draws),
    startJokers: Math.max(0, now.startJokers - was.startJokers),
  };
}

const LINE_NAMES: Record<PowerUpKind, readonly [string, string]> = {
  blockers: ["Joker Blocker", "Joker Blockers"],
  draws: ["Extra Draw", "Extra Draws"],
  startJokers: ["Starting Joker", "Starting Jokers"],
};

/** The result screen's line for new power-ups ("New: 1 Joker Blocker, 1 Starting Joker"), or null when there are none. */
export function powerUpsLine(counts: PowerUpCounts): string | null {
  const parts = KINDS.filter((kind) => counts[kind] > 0).map((kind) => `${counts[kind]} ${LINE_NAMES[kind][counts[kind] === 1 ? 0 : 1]}`);
  return parts.length > 0 ? `New: ${parts.join(", ")}` : null;
}

/** Earned minus spent, per kind, never below 0. */
export function inventoryOf(earned: PowerUpCounts, spent: PowerUpCounts): PowerUpCounts {
  return {
    blockers: Math.max(0, earned.blockers - spent.blockers),
    draws: Math.max(0, earned.draws - spent.draws),
    startJokers: Math.max(0, earned.startJokers - spent.startJokers),
  };
}

/** Merge two spent records (a device and the server): the larger count per kind. */
export function mergeSpent(a: PowerUpCounts, b: PowerUpCounts): PowerUpCounts {
  return {
    blockers: Math.max(a.blockers, b.blockers),
    draws: Math.max(a.draws, b.draws),
    startJokers: Math.max(a.startJokers, b.startJokers),
  };
}

/**
 * Retry keeps the loadout (R13): what was brought, cut per kind to what the inventory still has (a
 * win just spent some of it). The table's own sanitising (`powerUpsAllowed`, `startJokerOffered`)
 * then decides what the retry's star may really take.
 */
export function capToInventory(brought: PowerUpCounts, inventory: PowerUpCounts): PowerUpCounts {
  return {
    blockers: Math.min(brought.blockers, inventory.blockers),
    draws: Math.min(brought.draws, inventory.draws),
    startJokers: Math.min(brought.startJokers, inventory.startJokers),
  };
}

/** Cap spent at earned: the smaller count per kind. */
export function capSpent(spent: PowerUpCounts, earned: PowerUpCounts): PowerUpCounts {
  return {
    blockers: Math.min(spent.blockers, earned.blockers),
    draws: Math.min(spent.draws, earned.draws),
    startJokers: Math.min(spent.startJokers, earned.startJokers),
  };
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Read a stored spent record. Only a plain object whose present keys are non-negative integers is
 * accepted; a missing key counts as 0; anything else (a bad value, a non-object) is all zeros.
 */
export function parseSpent(raw: unknown): PowerUpCounts {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ...ZERO_POWER_UPS };
  const record = raw as Record<string, unknown>;
  const out: PowerUpCounts = { ...ZERO_POWER_UPS };
  for (const kind of KINDS) {
    const value = record[kind];
    if (value === undefined) continue;
    if (!isCount(value)) return { ...ZERO_POWER_UPS };
    out[kind] = value;
  }
  return out;
}

/**
 * The power-ups route's body check: exactly `{ spent: { blockers, draws, startJokers } }`, every count
 * a non-negative safe integer, no other key at either level. Null for anything else. `parseSpent`
 * maps bad input to zeros, which would hide a bad request, so the route uses this instead.
 */
export function parseSpentBody(raw: unknown): PowerUpCounts | null {
  if (!isPlainObject(raw)) return null;
  const top = Object.keys(raw);
  if (top.length !== 1 || top[0] !== "spent") return null;
  const spent = raw.spent;
  if (!isPlainObject(spent)) return null;
  const keys = Object.keys(spent);
  if (keys.length !== KINDS.length || !KINDS.every((kind) => keys.includes(kind))) return null;
  const out: PowerUpCounts = { ...ZERO_POWER_UPS };
  for (const kind of KINDS) {
    const value = spent[kind];
    if (!isCount(value)) return null;
    out[kind] = value;
  }
  return out;
}

/** Power-ups a seat used in a game's events: blocked jokers and extra draws. Other kinds stay 0. */
export function usedIn(events: readonly GameEvent[], seat: number): PowerUpCounts {
  let blockers = 0;
  let draws = 0;
  for (const event of events) {
    if (event.type === "JOKER_BLOCKED" && event.seat === seat) blockers++;
    else if (event.type === "EXTRA_DRAWN" && event.seat === seat) draws++;
  }
  return { blockers, draws, startJokers: 0 };
}

/** Per-kind sum. */
export function addCounts(a: PowerUpCounts, b: PowerUpCounts): PowerUpCounts {
  return {
    ...((a.otherUses || b.otherUses) && { otherUses: (a.otherUses ?? 0) + (b.otherUses ?? 0) }),
    blockers: a.blockers + b.blockers,
    draws: a.draws + b.draws,
    startJokers: a.startJokers + b.startJokers,
  };
}

/** No power-up picker at level 5 star 3 (the Glitter star-3 table). */
export function powerUpsAllowed(levelId: number, star: Star): boolean {
  return !(levelId === 5 && star === 3);
}

/** Each one-star boss attempt gets its own boost, separate from inventory. */
export function hasBossBoost(level: JourneyLevel, star: Star): boolean {
  return star === 1 && !!level.boss && jokerCount(level.base) > 0;
}

/** Never offer a second Starting Joker when the attempt already includes one. */
export function startJokerOffered(level: JourneyLevel, star: Star): boolean {
  return jokerCount(level.base) > 0 && !hasBossBoost(level, star);
}

/** The engine grant for the power-ups brought into a game. */
export function grantFor(brought: PowerUpCounts): PowerUpGrant {
  return {
    blockers: brought.blockers,
    draws: brought.draws,
    startJoker: brought.startJokers > 0,
  };
}

export function journeyGrant(level: JourneyLevel, star: Star, brought: PowerUpCounts): PowerUpGrant {
  const grant = grantFor(brought);
  if (!hasBossBoost(level, star)) return grant;
  return { ...grant, blockers: grant.blockers + 1, startJoker: true };
}

/** Free uses come first. Only the shortfall below the original paid balance
 * counts as spent, including when a device has no events from earlier turns. */
export function inventoryUsed(
  brought: PowerUpCounts,
  remaining: { blockers: number; draws: number } | null | undefined,
  startJokerDealt: boolean,
): PowerUpCounts {
  return {
    blockers: Math.max(0, brought.blockers - (remaining?.blockers ?? 0)),
    draws: Math.max(0, brought.draws - (remaining?.draws ?? 0)),
    startJokers: brought.startJokers > 0 && startJokerDealt ? 1 : 0,
  };
}

/** What is left of a brought pool after some of it was used: per kind, floor 0. */
export function remainingFor(brought: PowerUpCounts, used: PowerUpCounts): PowerUpCounts {
  return {
    blockers: Math.max(0, brought.blockers - used.blockers),
    draws: Math.max(0, brought.draws - used.draws),
    startJokers: Math.max(0, brought.startJokers - used.startJokers),
  };
}

/**
 * What one finished game used: the blocks and extra draws in ALL its events (seat 0 is you), plus
 * the Starting Joker when the engine dealt it (`state.powerUps[0].startJokerDealt`).
 */
export function gameUsed(events: readonly GameEvent[], startJokerDealt: boolean): PowerUpCounts {
  const used = usedIn(events, 0);
  return { ...used, startJokers: startJokerDealt ? 1 : 0 };
}

/**
 * The pool a series game is dealt (best of 3 shares one pool): game 1 gets what was brought, later
 * games what is left of it. The Starting Joker is for game 1 only.
 */
export function seriesBrought(brought: PowerUpCounts, usedSoFar: PowerUpCounts, gameIndex: number): PowerUpCounts {
  if (gameIndex === 0) return { ...brought };
  return { ...remainingFor(brought, usedSoFar), startJokers: 0 };
}

/** Every kind summed (the anonymous `powerUps` analytics number). */
export function totalUsed(used: PowerUpCounts): number {
  return used.blockers + used.draws + used.startJokers + (used.otherUses ?? 0);
}

import { jokerCount, powerOf } from "@/engine";
import type { GameEvent, RuleConfig } from "@/engine";
import type { TipId } from "./catalogue";

/** The card tips: which id, and the rank that carries the power at this table. */
export type CardTipId = Extract<TipId, `card.${string}`>;
export interface PlayedTip {
  id: CardTipId;
  /** The rank shown in the tip's text ("10", "Q", ...), or null for a tip without one (Joker, four of a kind). */
  rank: string | null;
}

/**
 * The card tip a delivered event batch calls for, or null (spec: first-time tips, Part 2).
 * The power comes from the table's own ruleset (`powerOf`), never from a named rank, so a custom
 * table with the Burn on a 9 explains the 9. A card with no power at this table (a plain 4, a 10
 * without the Burn) has no tip. A burn that no power card caused is four of a kind. Only the
 * first play in the batch counts: one tip at a time.
 */
export function playedTip(events: readonly GameEvent[] | undefined, config: RuleConfig | undefined): PlayedTip | null {
  if (!events || !config) return null;
  const played = events.find((e): e is Extract<GameEvent, { type: "PLAYED" }> => e.type === "PLAYED");
  if (!played) return null;
  const rank = played.cards[0]?.rank;
  if (!rank) return null;
  if (rank === "JOKER") return jokerCount(config) > 0 ? { id: "card.joker", rank: null } : null;
  const power = powerOf(rank, config);
  if (power === "burn") return { id: "card.burn", rank };
  if (events.some((e) => e.type === "PILE_BURNED")) return { id: "card.fourKind", rank: null };
  return power ? { id: `card.${power}`, rank } : null;
}

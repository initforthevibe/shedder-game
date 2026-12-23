import type { Card, Rank, RuleConfig, SeatState } from "./types";
import { NATURAL_VALUE, naturalValue, powerOf } from "./powers";

/**
 * Natural values for ranked comparison (2 lowest, A highest). A card's power, not its value,
 * decides whether it is wild (`isWild`); a 2 or 10 without a power is a plain card with its value.
 */
export const RANK_VALUE: Record<Exclude<Rank, "JOKER">, number> = NATURAL_VALUE;

/** Playable on anything: the joker, and the reset, burn and mirror cards. */
export function isWild(rank: Rank, config: RuleConfig): boolean {
  if (rank === "JOKER") return true;
  const p = powerOf(rank, config);
  return p === "reset" || p === "burn" || p === "mirror";
}

/**
 * The pile's effective top rank: scans down through transparent mirror cards. Null = effectively
 * empty, play anything.
 */
export function effectiveTop(pile: Card[], config: RuleConfig): Rank | null {
  for (let i = pile.length - 1; i >= 0; i--) {
    const r = pile[i].rank;
    if (powerOf(r, config) === "mirror") continue;
    return r;
  }
  return null;
}

export function canPlayRank(rank: Rank, pile: Card[], config: RuleConfig): boolean {
  const top = effectiveTop(pile, config);
  const topPower = top === null ? null : powerOf(top, config);
  // The burn card plays on anything by default, the under card included. The "tens go low" house
  // rule restricts it to a top of value 9 or lower, never the under card. An empty pile and a
  // defensively lingering burn or joker top stay open (fall through to wild).
  if (
    config.prison.tenOnLow &&
    powerOf(rank, config) === "burn" &&
    top !== null && topPower !== "burn" && top !== "JOKER"
  ) {
    return topPower !== "under" && naturalValue(top) <= 9;
  }
  if (isWild(rank, config)) return true;
  if (top === null) return true;
  if (topPower === "under") return naturalValue(rank) <= naturalValue(top); // that rank or lower
  // The burn card always burns and a joker stand-off clears the pile, so neither should persist as
  // the effective top; treat it defensively as an open pile if it does.
  if (topPower === "burn" || top === "JOKER") return true;
  // A reset on top means anything goes.
  if (topPower === "reset") return true;
  return naturalValue(rank) >= naturalValue(top);
}

/** Zone order: hand until empty, then face-up, then hole (spec §2.3). */
export function currentZone(seat: SeatState): "hand" | "faceUp" | "hole" {
  if (seat.hand.length > 0) return "hand";
  if (seat.faceUp.length > 0) return "faceUp";
  return "hole";
}

import { jokerCount, shuffle, swapJokerIntoHand, type GameState } from "@/engine";
import type { Star } from "./difficulty";
import type { JourneyFormat } from "./format";
import type { JourneyLevel } from "./levels";

/**
 * The boss edge (DEV-1002, reworked DEV-1165). Every boss plays 3 face-down, 3 face-up and 3 hand cards; the
 * only open advantage is jokers in hand: half the level deck's jokers, taken from the draw pile in place of
 * hand cards. Star 3 also demands a rematch (a best of 3).
 *
 * Pure and journey only: road levels, rooms and leagues never get one.
 */
export interface BossEdge {
  jokers: number;
  bestOf?: 3;
}

export const NO_EDGE: BossEdge = { jokers: 0 };

/** How a boss presents its edge on the level sheet. */
const EDGE_VERB: Record<string, string> = {
  Glitter: "steals the spotlight",
  Harambe: "finds perfect focus",
  "Card Shark": "stacks the deck",
  "The Reaper": "calls in old debts",
  "The Jester": "has tricks up his sleeve",
  "Lord Shithead": "takes the royal pick",
};

/** The edge of a level at a star: only a boss duel has one. */
export function bossEdgeFor(level: Pick<JourneyLevel, "boss" | "format" | "base">, star: Star): BossEdge {
  if (!level.boss || level.format?.kind !== "duel") return NO_EDGE;
  const jokers = Math.floor(jokerCount(level.base) / 2);
  return star === 3 ? { jokers, bestOf: 3 } : { jokers };
}

/** The format a level plays at a star: a boss edge with `bestOf` turns the duel into a 1v1 best of 3. */
export function formatAtStar(level: Pick<JourneyLevel, "boss" | "format" | "base">, star: Star, base: JourneyFormat): JourneyFormat {
  const edge = bossEdgeFor(level, star);
  return edge.bestOf ? { kind: "series", decks: base.decks, bestOf: edge.bestOf } : base;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The level sheet's lines for an edge (the first names the boss), or none without one. */
export function edgeLines(boss: string, edge: BossEdge): string[] {
  if (edge.jokers <= 0) return [];
  const lines = [`Boss edge: ${boss} ${EDGE_VERB[boss] ?? "has an edge"}: ${plural(edge.jokers, "joker", "jokers")} in hand from the start.`];
  if (edge.bestOf) lines.push(`${boss} demands a rematch: best of ${edge.bestOf}, win two games to move on.`);
  return lines;
}

/**
 * Tops the boss's hand up to `edge.jokers` real deck jokers before play: each wanted joker comes out of the draw
 * pile and swaps with the seat's weakest hand card (by TAX_ORDER), which goes into the draw pile; the draw pile
 * is then reshuffled with the engine rng. Hand and table sizes never change. Returns a new state; the input is
 * not changed. Only in the swap phase; otherwise the state comes back as it was.
 */
export function applyBossEdge(state: GameState, seat: number, edge: BossEdge): GameState {
  if (state.phase !== "swap" || !state.seats[seat] || edge.jokers <= 0) return state;
  const s = structuredClone(state);
  const me = s.seats[seat];
  const wanted = edge.jokers - me.hand.filter((c) => c.rank === "JOKER").length;
  for (let k = 0; k < wanted; k++) {
    if (!swapJokerIntoHand(s, seat)) break;
  }
  const mixed = shuffle(s.drawPile, s.rngState);
  s.drawPile = mixed.items;
  s.rngState = mixed.state;
  return s;
}

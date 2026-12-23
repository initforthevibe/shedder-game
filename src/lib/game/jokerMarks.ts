import { jokerCount } from "@/engine/powers";
import type { GameView } from "@/engine/view";
import { jokerVictimSeat } from "@/components/table/popups/jokerVictim";

/** What `jokerMarks` reads: all of it is in every player's view. */
export type JokerMarksView = Pick<GameView, "phase" | "interrupt" | "seats" | "direction"> & Partial<Pick<GameView, "config">>;

export interface JokerMarks {
  /** Eats the pile if nobody counters before the window ends (`jokerVictimSeat`). */
  receiver: number | null;
  /** Threw the latest joker: the one a counter would hit. */
  aggressor: number | null;
}

const NONE: JokerMarks = { receiver: null, aggressor: null };

/**
 * The two seats marked during a joker stand-off (Expansion, `cards.joker`), or nulls when no
 * stand-off window is open. While the window is open (phase `jokerStandoff`, a joker interrupt):
 * the receiver is `jokerVictimSeat(view, chain)` (the next player still in after the thrower, or
 * the second-to-last seat in the chain once someone countered) and the aggressor is the last seat
 * in the chain. A counter appends to the chain, so both move at once; the window's end clears the
 * interrupt (the pile is eaten, or the game ends) and both go. The engine never lets a seat counter
 * its own joker, so the two differ; if they ever coincide only the receiver is marked.
 */
export function jokerMarks(view: JokerMarksView): JokerMarks {
  if (view.phase !== "jokerStandoff") return NONE;
  const it = view.interrupt;
  if (!it || it.kind !== "joker" || it.chain.length === 0) return NONE;
  if (view.config && jokerCount(view.config) === 0) return NONE;
  const n = view.seats.length;
  const valid = (s: number) => Number.isInteger(s) && s >= 0 && s < n;
  const victim = jokerVictimSeat(view, it.chain);
  const last = it.chain[it.chain.length - 1];
  const receiver = valid(victim) ? victim : null;
  const aggressor = valid(last) && last !== receiver ? last : null;
  return { receiver, aggressor };
}

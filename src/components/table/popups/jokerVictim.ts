import type { GameView } from "@/engine/view";

/**
 * Who eats the pile if the joker stand-off lands now. Must match the engine's
 * resolveJokerStandoff: the second-to-last seat in the chain once someone countered,
 * else the next player still in after the thrower (by direction), never the thrower.
 */
export function jokerVictimSeat(view: Pick<GameView, "seats" | "direction">, chain: number[]): number {
  if (chain.length >= 2) return chain[chain.length - 2];
  const from = chain[0];
  const total = view.seats.length;
  let i = from;
  for (let step = 0; step < total; step++) {
    i = (i + view.direction + total) % total;
    if (!view.seats[i]?.out) return i;
  }
  return from;
}

import type { GameState } from "@/engine/types";

/**
 * Practice pauses while a last-card showdown plays (the table calls `hold`). Time does not stop,
 * so on release every running deadline (the turn clock, an interrupt window, a steal window) is
 * pushed back by the time held: nothing can expire during the reveal, and each player gets the
 * time they had left. A deadline of 0 means "none" and stays 0. Never mutates its input.
 */
export function shiftDeadlines(state: GameState, ms: number): GameState {
  if (!(ms > 0)) return state;
  const s = structuredClone(state);
  if (s.turnDeadline > 0) s.turnDeadline += ms;
  if (s.interrupt && s.interrupt.deadline > 0) s.interrupt.deadline += ms;
  if (s.steal && s.steal.deadline > 0) s.steal.deadline += ms;
  return s;
}

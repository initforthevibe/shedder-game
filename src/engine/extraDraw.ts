import { canPlayRank, currentZone } from "./cards";
import { answersNomination } from "./powers";
import type { GameState } from "./types";

/**
 * Journey power-up gate shared by `legalActions` and `doExtraDraw`: it is the seat's turn, the play
 * zone is the hand, no hand card is playable on the pile by the normal rules (Expert's "any card"
 * does not count, and under an Ace nomination only an answering card counts), the draw pile has a
 * card and the seat holds an Extra Draw.
 */
export function extraDrawAllowed(state: GameState, idx: number): boolean {
  const seat = state.seats[idx];
  if (!seat || state.phase !== "turn" || state.activeSeat !== idx || seat.out) return false;
  if ((state.powerUps?.[idx]?.draws ?? 0) < 1 || state.drawPile.length === 0) return false;
  if (currentZone(seat) !== "hand") return false;
  return !seat.hand.some(
    (c) =>
      canPlayRank(c.rank, state.pile, state.config) &&
      (!state.mustAnswerNomination || answersNomination(c.rank, state.config)),
  );
}

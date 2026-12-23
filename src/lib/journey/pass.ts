import type { BestStar } from "./progress";

/** The id of the human seat in every journey (and practice) game. */
export const YOU = "you";

/** Won means finished first. */
export function youWon(finishedOrder: readonly string[], youId: string = YOU): boolean {
  return finishedOrder[0] === youId;
}

/** 1 for the winner, up to the number of players; 0 when you are not in the list. */
export function placeOf(finishedOrder: readonly string[], youId: string = YOU): number {
  return finishedOrder.indexOf(youId) + 1;
}

/** Score the actual finish. On early exit the original table size still
 * matters, since bots can have cards left when the result is recorded. */
export function starsForFinish(
  finishedOrder: readonly string[],
  assisted: boolean,
  players = finishedOrder.length,
  youId: string = YOU,
): BestStar {
  const place = placeOf(finishedOrder, youId);
  if (!place || place >= players) return 0;
  if (assisted) return 1;
  return place === 1 ? 3 : 2;
}

/** Points by finishing position: winner 4, second 2, third 1. */
const PLACE_POINTS = [4, 2, 1];

/**
 * League points for finishing in `position` (1-based) at a table of `playerCount`.
 * Last place is the shithead and always scores 0, so a three-player game pays 4, 2, 0
 * and a two-player game 4, 0.
 */
export function pointsFor(position: number, playerCount: number): number {
  if (position >= playerCount) return 0;
  return PLACE_POINTS[position - 1] ?? 0;
}

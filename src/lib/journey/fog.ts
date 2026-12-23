import { LEVEL_COUNT } from "./levels";
import { MAP_HEIGHT, stopFor, toImagePx } from "./mapLayout";
import type { Walk } from "./walk";

/**
 * The mist over the Story Mode map (DEV-894, slice 2 of `2026-11-23-story-map-window-design.md`): what
 * lies beyond the level you have to beat next is covered, so the map unfolds as you play. Pure, no React.
 * Nothing here is stored: the boundary comes from the frontier and the stop positions in `mapLayout`.
 */

/** The mist starts this many image px below the frontier stop, so the stop, its stars and its label stay clear. */
export const FOG_MARGIN_PX = 150;

/** How long the mist takes to lift after a win, before the walk to the next stop starts. */
export const FOG_LIFT_MS = 900;

/**
 * Where the mist starts, in percent of the full map height: a margin below the frontier stop. Null at the
 * last level, where nothing lies beyond (and once every level is beaten the frontier is the last level).
 */
export function fogTopPct(frontier: number): number | null {
  if (frontier >= LEVEL_COUNT) return null;
  const stop = stopFor(frontier);
  if (!stop) return null;
  return ((toImagePx(stop).y + FOG_MARGIN_PX) / MAP_HEIGHT) * 100;
}

/**
 * The frontier the mist is drawn for. Right after a win the progress already has the new frontier, but
 * the mist must first be seen at the stop you came from and then lift: until `lifted`, it holds there.
 */
export function fogFrontier(frontier: number, winWalk: Walk | null, lifted: boolean): number {
  return winWalk && !lifted ? winWalk.from : frontier;
}

/** A stop's pin is drawn only up to the frontier; the ones beyond stay hidden under the mist (no silhouettes). */
export function pinVisible(level: number, frontier: number): boolean {
  return level <= frontier;
}

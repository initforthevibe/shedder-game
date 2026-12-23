import { LEVEL_COUNT } from "./levels";
import { bestStarOf, type BestStar, type JourneyProgress } from "./progress";

/**
 * Local progress and the account's progress, merged on sign-in (DEV-595): per level the higher star
 * wins, because stars only go up. Both inputs are valid maps (`parseProgress` guarantees the level
 * order), and the per-level maximum of two valid maps is valid, so no repair is needed. Pure; the
 * inputs are not changed. A level at 0 stars is left out, like everywhere else.
 */
export function mergeProgress(local: JourneyProgress, server: JourneyProgress): JourneyProgress {
  const out: JourneyProgress = {};
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const star = Math.max(bestStarOf(local, level), bestStarOf(server, level)) as BestStar;
    if (star > 0) out[level] = star;
  }
  return out;
}

/**
 * What to do after a pull (DEV-595 glue): the merged map, whether the device's copy must be rewritten
 * (the account knew more) and whether the account must be told (the device knew more). Pure.
 */
export function reconcileProgress(
  local: JourneyProgress,
  server: JourneyProgress,
): { merged: JourneyProgress; writeLocal: boolean; pushServer: boolean } {
  const merged = mergeProgress(local, server);
  return { merged, writeLocal: !sameProgress(merged, local), pushServer: !sameProgress(merged, server) };
}

/** True when both maps hold the same star at every level. */
export function sameProgress(a: JourneyProgress, b: JourneyProgress): boolean {
  for (let level = 1; level <= LEVEL_COUNT; level++) if (bestStarOf(a, level) !== bestStarOf(b, level)) return false;
  return true;
}

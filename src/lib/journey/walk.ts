import { LEVEL_COUNT, levelById } from "./levels";
import { bestStarOf, type JourneyProgress } from "./progress";
import { currentLevelId } from "./roadView";

/**
 * The walker on the road (DEV-767, spec `2026-11-20-journey-clay-map-design.md`): pure rules for when the
 * player's picture walks from one stop to the next, how long it takes and what the next stop's host says.
 * No React, no storage, no clock.
 */

/** A walk from the stop you just passed to the next one (level ids). */
export interface Walk {
  from: number;
  to: number;
}

/**
 * The walk to play when you come back to the road: only when a level that was not passed before the
 * game is passed now (a soft pass counts) and there is a next level. A loss, a quit, a replay of a beaten
 * level at a higher star, the last level and a plain reload all return null.
 */
export function walkBetween(before: JourneyProgress, after: JourneyProgress): Walk | null {
  const from = currentLevelId(before);
  if (from === null) return null;
  if (bestStarOf(before, from) !== 0 || bestStarOf(after, from) === 0) return null;
  if (from >= LEVEL_COUNT) return null;
  return { from, to: from + 1 };
}

/**
 * Where a walker can go (DEV-834): one point per stop and one SVG path per hop (segment i joins stop i + 1
 * to stop i + 2), all in the units of `box`. The road (x percent, y in px) and the illustrated map (image
 * pixels) both give one, so `RoadWalker` does not care which screen it is on.
 */
export interface WalkGeometry {
  box: { w: number; h: number };
  points: { x: number; y: number }[];
  segments: string[];
}

/** The stop the walker stands on: the level to play next, the last level once everything is beaten. */
export function restingLevel(progress: JourneyProgress): number {
  return currentLevelId(progress) ?? LEVEL_COUNT;
}

/** About 700 ms per hop between two stops, never under 500 ms or over 1800 ms. */
export function walkDurationMs(hops: number): number {
  return Math.min(1800, Math.max(500, Math.round(hops) * 700));
}

/** The road segments (0-based, segment i joins level i + 1 and i + 2) a walk from one level to another crosses. */
export function walkSegmentRange(from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from - 1; i < to - 1; i++) out.push(i);
  return out;
}

/**
 * The hops a walk crosses and which way (DEV-894): a walk back up the map runs the same segments as the
 * walk down, in reverse, so the walker can step to any earlier stop along the painted path.
 */
export function walkSpan(walk: Walk): { segments: number[]; reverse: boolean } {
  const reverse = walk.to < walk.from;
  const segments = reverse ? walkSegmentRange(walk.to, walk.from) : walkSegmentRange(walk.from, walk.to);
  return { segments, reverse };
}

/** What the host of the stop you arrive at says: that level's intro line and its speaker. */
export function greetingFor(level: number): { speaker: string; text: string } | null {
  const l = levelById(level);
  return l ? { speaker: l.intro.speaker, text: l.intro.text } : null;
}

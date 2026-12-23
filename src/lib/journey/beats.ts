import { LEVEL_COUNT } from "./levels";
import { bestStarOf, type JourneyProgress } from "./progress";
import type { SceneId } from "./scenes";

/**
 * Story beats between levels (DEV-906, spec `2026-11-23-story-beats-between-levels-design.md`): after the first
 * pass of a level, back on the map, an optional clip plays and then Grandma rings with a short update (a
 * `DialogueScene`). Pure, no React, no storage.
 *
 * Beats are derived, never triggered once: a passed level whose beat scene is unseen has a pending beat, and the
 * lowest one plays first. A reload, a second device or a missed screen therefore never skips or repeats one. The
 * seen state is the existing seen-scenes set (one scene id covers clip plus text), so nothing new is stored.
 */

export interface BeatVideo {
  /** The clip, under `public/`. */
  src: string;
  /** A still from the clip, shown before it plays, when the browser refuses to play it, and under reduced motion. */
  poster: string;
  /** What happens in the clip, for screen readers and the poster screen. */
  caption: string;
}

/** The finale's three beats, in play order (DEV-1175): part A, then clip C7 and part B, then clip C8 and the last line. */
export const ENDING_BEAT_IDS = ["ending", "ending-home", "ending-cardnight"] as const;

/** A beat's id: `beat-1` to `beat-10`, and the three ending beats for the finale (DEV-1175). */
export type BeatId = (`beat-${number}` | (typeof ENDING_BEAT_IDS)[number]) & SceneId;

/** Whether a scene is one of the finale's (the dialogue then says "The ending", not "Grandma is calling"). */
export function isEndingScene(id: string): boolean {
  return (ENDING_BEAT_IDS as readonly string[]).includes(id);
}

export interface Beat {
  id: BeatId;
  /** The level whose first pass calls for this beat. */
  level: number;
  /** A clip to play before the text, when the beat has one. */
  video?: BeatVideo;
  /** The text update (the same id as the beat). */
  scene: SceneId;
}

const THEFT_CLIP: BeatVideo = {
  src: "/video/grandma-theft-cutscene.mp4",
  poster: "/video/grandma-theft-cutscene.webp",
  caption: "The friendly stranger grabs Grandma's box of cards and runs off.",
};

/** The Ace clips (DEV-1175, brief docs/studio/briefs/2026-12-01-ace-clips.md): after a boss is beaten, before the call. */
const GLITTER_ACE_CLIP: BeatVideo = {
  src: "/video/beat-5-glitter-ace.mp4",
  poster: "/video/beat-5-glitter-ace.webp",
  caption: "Glitter blows you a kiss and slides over the Ace of clubs. You tuck it in your pocket beside the gold crown.",
};

const HARAMBE_ACE_CLIP: BeatVideo = {
  src: "/video/beat-6-harambe-ace.mp4",
  poster: "/video/beat-6-harambe-ace.webp",
  caption: "Harambe bows and offers you the Ace of hearts on his open palm. Two Aces in your pocket now.",
};

const CARD_SHARK_ACE_CLIP: BeatVideo = {
  src: "/video/beat-8-cardshark-ace.mp4",
  poster: "/video/beat-8-cardshark-ace.webp",
  caption: "The Card Shark flicks you the Ace of diamonds. A gold coin nobody claims sits by his chips.",
};

const REAPER_ACE_CLIP: BeatVideo = {
  src: "/video/beat-9-reaper-ace.mp4",
  poster: "/video/beat-9-reaper-ace.webp",
  caption: "The Reaper lays down the Ace of spades and every candle flares. All four Aces are in your pocket.",
};

/**
 * One beat per level for levels 1 to 10 (Grandma's call). Level 11, the finale, has three beats (DEV-1175): the king
 * unmasked in the throne room, then Grandma's kitchen, then card night. They play one after another, in this order,
 * because `beatToPlay` takes the first unseen beat and a finished scene is marked seen. Clips slot in as `video`
 * (the ending clips C7 and C8 are not made yet).
 */
export const BEATS: readonly Beat[] = [
  { id: "beat-1", level: 1, video: THEFT_CLIP, scene: "beat-1" },
  { id: "beat-2", level: 2, scene: "beat-2" },
  { id: "beat-3", level: 3, scene: "beat-3" },
  { id: "beat-4", level: 4, scene: "beat-4" },
  { id: "beat-5", level: 5, video: GLITTER_ACE_CLIP, scene: "beat-5" },
  { id: "beat-6", level: 6, video: HARAMBE_ACE_CLIP, scene: "beat-6" },
  { id: "beat-7", level: 7, scene: "beat-7" },
  { id: "beat-8", level: 8, video: CARD_SHARK_ACE_CLIP, scene: "beat-8" },
  { id: "beat-9", level: 9, video: REAPER_ACE_CLIP, scene: "beat-9" },
  { id: "beat-10", level: 10, scene: "beat-10" },
  { id: "ending", level: 11, scene: "ending" },
  { id: "ending-home", level: 11, scene: "ending-home" },
  { id: "ending-cardnight", level: 11, scene: "ending-cardnight" },
];

/** The first beat a level's first pass calls for (part A of the ending for level 11), or null off the road. */
export function beatFor(level: number): Beat | null {
  return level >= 1 && level <= LEVEL_COUNT ? (BEATS.find((b) => b.level === level) ?? null) : null;
}

/** The beat to play now: the lowest passed level whose beat was not seen yet, or null. */
export function beatToPlay(progress: JourneyProgress, seen: ReadonlySet<string>): Beat | null {
  for (const beat of BEATS) {
    if (bestStarOf(progress, beat.level) > 0 && !seen.has(beat.scene)) return beat;
  }
  return null;
}

/**
 * The old-player catch-up: a player who had progress before beats existed would otherwise get every beat in a
 * row. A player who has never seen any beat has every beat of a passed level marked seen except the one of the
 * latest passed level (for a player who finished the road, that is the ending). Returns the scene ids to mark; empty once any beat was seen
 * (every beat after release is shown one by one, so that only happens to players from before).
 */
export function catchUpBeats(progress: JourneyProgress, seen: ReadonlySet<string>): SceneId[] {
  if (BEATS.some((b) => seen.has(b.scene))) return [];
  let latest = 0;
  for (let level = 1; level <= LEVEL_COUNT; level++) if (bestStarOf(progress, level) > 0) latest = level;
  return BEATS.filter((b) => b.level < latest && bestStarOf(progress, b.level) > 0).map((b) => b.scene);
}

/** `seen` plus the catch-up, as a new set (what the map should decide on before the catch-up is stored). */
export function withCatchUp(progress: JourneyProgress, seen: ReadonlySet<string>): ReadonlySet<string> {
  const extra = catchUpBeats(progress, seen);
  return extra.length === 0 ? seen : new Set([...seen, ...extra]);
}

/**
 * The beat whose clip a player may watch again at this level (owner 2026-11-23): the level is passed and its beat
 * has a clip. A clip is unlocked by passing its level, whether or not the beat was seen or skipped. Never changes
 * seen state.
 */
export function rewatchBeat(level: number, progress: JourneyProgress): Beat | null {
  if (bestStarOf(progress, level) <= 0) return null;
  // The level's first beat with a clip: for the finale that is C7, not part A (which has none).
  return BEATS.find((b) => b.level === level && b.video) ?? null;
}

/** Every beat with a clip the player has unlocked, lowest level first. */
export function rewatchable(progress: JourneyProgress): Beat[] {
  return BEATS.filter((b) => b.video && bestStarOf(progress, b.level) > 0);
}

import { LEVEL_COUNT, levelById } from "./levels";
import { bestStarOf, type JourneyProgress } from "./progress";
import type { Walk } from "./walk";
import { restingLevel } from "./walk";

/**
 * Stepping on the Story Mode map window (DEV-894, spec `2026-11-23-story-map-window-design.md`): you
 * stand on one stop, walk up to the previous or down to the next one, back to any stop you have reached,
 * but never past the first level you have not beaten (the frontier). Pure: no React, no storage, no clock.
 * Where you stand is UI state only; progress, unlocks and the soft pass are untouched.
 */

export type StepDir = "up" | "down";

/** Why a step did not move: the frontier (beat it first), the first stop, or the end of the road. */
export type BlockReason = "frontier" | "start" | "end";

export type StepResult = { kind: "move"; to: number } | { kind: "blocked"; reason: BlockReason };

/** The first level you have not passed (the level to play next), the last level once all are beaten. */
export function frontierLevel(progress: JourneyProgress): number {
  return restingLevel(progress);
}

/**
 * One step from the stop you stand on. Up is the previous stop, down the next. Down on the frontier is
 * blocked; on the last stop it is the end of the road when that stop is beaten (`frontierBeaten`, by default
 * true for the last level, since the frontier only reaches it unbeaten while it is the level to play).
 */
export function stepTarget(at: number, dir: StepDir, frontier: number, frontierBeaten = frontier >= LEVEL_COUNT): StepResult {
  if (dir === "up") return at <= 1 ? { kind: "blocked", reason: "start" } : { kind: "move", to: at - 1 };
  if (at >= frontier) return { kind: "blocked", reason: at >= LEVEL_COUNT && frontierBeaten ? "end" : "frontier" };
  return { kind: "move", to: at + 1 };
}

/** Tapping a visible stop: walk straight there when it is not past the frontier. */
export function jumpTarget(at: number, to: number, frontier: number): StepResult | { kind: "here" } {
  if (to === at) return { kind: "here" };
  if (to > frontier) return { kind: "blocked", reason: "frontier" };
  if (to < 1) return { kind: "blocked", reason: "start" };
  return { kind: "move", to };
}

/** A swipe needs this much vertical travel (px) and must be mostly vertical. */
export const SWIPE_MIN_PX = 36;

/**
 * The step a vertical swipe on the window asks for: the finger going up pulls the map up and moves you on
 * (down the road), the finger going down takes you back. Null for a short or mostly sideways move.
 */
export function swipeDir(dx: number, dy: number): StepDir | null {
  if (Math.abs(dy) < SWIPE_MIN_PX || Math.abs(dy) < Math.abs(dx) * 1.2) return null;
  return dy < 0 ? "down" : "up";
}

/** The balloon when a step is blocked at the frontier: the frontier level's own name. */
export function blockedLine(frontier: number): string {
  const level = levelById(frontier);
  return level ? `Beat ${level.title} first.` : "Beat this level first.";
}

/** What a screen reader hears when you arrive at a stop. */
export function standAnnouncement(level: number, progress: JourneyProgress): string {
  const l = levelById(level);
  if (!l) return "";
  const stars = bestStarOf(progress, level);
  if (l.boss && stars > 0) return `Level ${level}, ${l.title}, boss beaten.`;
  const state = stars > 0 ? `beaten, ${stars} ${stars === 1 ? "star" : "stars"}` : "next up";
  return `Level ${level}, ${l.title}, ${state}.`;
}

// The stepping state ------------------------------------------------------------

export interface StepState {
  /** Follow late progress updates until a walk or explicit placement chooses a stop. */
  followStart: boolean;
  /** The stop you stand on (the one you left, while walking). */
  at: number;
  walk: Walk | null;
  /** One step pressed during a walk, played when it ends. */
  queued: StepDir | null;
  /** The latest blocked step; `seq` grows with each, so the bump replays. */
  bump: { seq: number; reason: BlockReason } | null;
}

export type StepAction =
  | { type: "syncStart"; at: number }
  | { type: "step"; dir: StepDir; frontier: number }
  | { type: "jump"; to: number; frontier: number }
  /** The walk reached its end; `held` is the direction still held down (a key or the on-screen key). */
  | { type: "walkEnd"; held: StepDir | null; frontier: number }
  /** Stand on a stop without walking (after the win walk, or when the frontier moves). */
  | { type: "place"; at: number; frontier?: number };

export function initialSteps(at: number): StepState {
  return { at, followStart: true, walk: null, queued: null, bump: null };
}

function apply(state: StepState, result: StepResult): StepState {
  if (result.kind === "move") return { ...state, followStart: false, walk: { from: state.at, to: result.to } };
  return { ...state, bump: { seq: (state.bump?.seq ?? 0) + 1, reason: result.reason } };
}

/** One hop at a time; a step pressed during a walk waits for it, a held key keeps walking until the frontier. */
export function mapStepReducer(state: StepState, action: StepAction): StepState {
  switch (action.type) {
    case "syncStart":
      return state.followStart && state.at !== action.at ? initialSteps(action.at) : state;
    case "step":
      if (state.walk) return state.queued === action.dir ? state : { ...state, queued: action.dir };
      return apply(state, stepTarget(state.at, action.dir, action.frontier));
    case "jump": {
      if (state.walk) return state;
      const r = jumpTarget(state.at, action.to, action.frontier);
      if (r.kind === "here") return state;
      return apply(state, r);
    }
    case "walkEnd": {
      if (!state.walk) return state;
      const arrived: StepState = { ...state, at: state.walk.to, walk: null, queued: null };
      const next = action.held ?? state.queued;
      return next ? apply(arrived, stepTarget(arrived.at, next, action.frontier)) : arrived;
    }
    case "place": {
      const at = action.frontier !== undefined ? Math.min(action.at, action.frontier) : action.at;
      return { ...state, followStart: false, at: Math.max(1, at), walk: null, queued: null };
    }
  }
}

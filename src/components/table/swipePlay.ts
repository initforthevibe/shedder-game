/**
 * Swipe to play (phone layout, finger): the pure rules. `useFeltDrag` is the thin glue that feeds a
 * touch gesture through `stepSwipe` and acts on its effects. Spec: docs/superpowers/specs/2026-11-18-swipe-to-play-design.md.
 *
 * The hand row scrolls sideways natively (`touch-action: pan-x`), so a gesture on a card is one of:
 * a tap (nothing moves), a scroll (mostly sideways first: the browser takes it and we stand down),
 * or a swipe (mostly upward first: it becomes a drag). Downward or too-diagonal moves are neither.
 */

/** Travel (px) before a touch gesture is read as anything but a tap. */
export const SWIPE_LOCK_PX = 10;
/** A swipe needs the upward travel to be at least this many times the sideways travel. */
export const SWIPE_UP_RATIO = 1.2;
/** A diagonal that is still neither after this much travel (px) is given up: nothing plays, nothing scrolls. */
export const SWIPE_GIVE_UP_PX = 28;
/** How far outside the pile's box (px) a release still counts as on the pile, for a finger. Desktop uses 24. */
export const PHONE_DROP_SLOP_PX = 48;
/** The ghost card rides this far (px) above the finger, so the finger never hides it. */
export const TOUCH_GHOST_LIFT_PX = 56;
/** A flick: upward speed (px per ms) over the last `FLICK_WINDOW_MS`, and total upward travel (px). */
export const FLICK_MIN_VELOCITY = 0.6;
export const FLICK_WINDOW_MS = 80;
export const FLICK_MIN_TRAVEL_PX = 40;

export type SwipeIntent = "undecided" | "scroll" | "swipe" | "cancel";

/**
 * What a gesture that has moved (dx, dy) from its press is turning into (dy < 0 is up).
 * - under `SWIPE_LOCK_PX` both ways: undecided (still possibly a tap);
 * - mostly upward (up >= 10 and up >= 1.2 x sideways): swipe;
 * - sideways first (sideways >= 10 and more than the vertical travel): scroll, the browser's;
 * - downward (10 or more, at least as far as sideways): cancel;
 * - a diagonal in between stays undecided until it resolves, or is given up after `SWIPE_GIVE_UP_PX`.
 */
export function swipeIntent(dx: number, dy: number): SwipeIntent {
  const ax = Math.abs(dx);
  const up = -dy;
  if (ax < SWIPE_LOCK_PX && Math.abs(dy) < SWIPE_LOCK_PX) return "undecided";
  if (up >= SWIPE_LOCK_PX && up >= SWIPE_UP_RATIO * ax) return "swipe";
  if (ax >= SWIPE_LOCK_PX && ax > Math.abs(dy)) return "scroll";
  if (dy >= SWIPE_LOCK_PX && dy >= ax) return "cancel";
  return Math.hypot(dx, dy) >= SWIPE_GIVE_UP_PX ? "cancel" : "undecided";
}

export interface SwipeSample {
  x: number;
  y: number;
  /** Milliseconds (the event's timeStamp). */
  t: number;
}

/**
 * A fast short upward flick plays without reaching the pile (thumb room). `samples` are the moves of the
 * gesture in time order, ending with the release (so a finger that rested before lifting has no speed);
 * `startY` is where the press began. A flick is at least `FLICK_MIN_TRAVEL_PX` up from the press and, over
 * the last `FLICK_WINDOW_MS` before the release, at least `FLICK_MIN_VELOCITY` px per ms upward.
 */
export function isFlick(samples: readonly SwipeSample[], startY: number): boolean {
  const last = samples[samples.length - 1];
  if (!last || startY - last.y < FLICK_MIN_TRAVEL_PX) return false;
  let first = last;
  for (let i = samples.length - 2; i >= 0 && last.t - samples[i].t <= FLICK_WINDOW_MS; i--) first = samples[i];
  const dt = last.t - first.t;
  if (dt <= 0) return false;
  return (first.y - last.y) / dt >= FLICK_MIN_VELOCITY;
}

export type SwipeState =
  | { phase: "idle" }
  | { phase: "pressed"; id: number; x0: number; y0: number; samples: SwipeSample[] }
  | { phase: "dragging"; id: number; x0: number; y0: number; samples: SwipeSample[] }
  /** Scroll, cancel or given up: ignore this finger until it lifts. */
  | { phase: "settled"; id: number };

export type SwipeEvent =
  | { type: "down"; id: number; x: number; y: number; t: number; primary: boolean }
  /** `over`: the ghost is over the pile plus the slop; `outside`: the finger left the table column. */
  | { type: "move"; id: number; x: number; y: number; t: number; over: boolean; outside: boolean }
  | { type: "up"; id: number; x: number; y: number; t: number; over: boolean }
  | { type: "cancel"; id: number };

/**
 * What the glue must do: `begin` (the swipe locked in: make the grabbed cards the selection, show the ghost),
 * `drag` (a move while dragging: place the ghost, update the ring), `drop` (release that plays: onDrop),
 * `end` (the drag ended without playing). `swallow`: a real drag ended, so the click that may follow the
 * release must not toggle the card.
 */
export interface SwipeStep {
  state: SwipeState;
  effect: "none" | "begin" | "drag" | "drop" | "end";
  swallow: boolean;
}

const IDLE: SwipeState = { phase: "idle" };
const keep = (state: SwipeState): SwipeStep => ({ state, effect: "none", swallow: false });
const MAX_SAMPLES = 12;

/** The swipe session as a reducer: one finger at a time (a second finger is ignored), cancel plays nothing. */
export function stepSwipe(state: SwipeState, ev: SwipeEvent): SwipeStep {
  if (ev.type === "down") {
    if (state.phase !== "idle" || !ev.primary) return keep(state);
    return keep({ phase: "pressed", id: ev.id, x0: ev.x, y0: ev.y, samples: [{ x: ev.x, y: ev.y, t: ev.t }] });
  }
  if (state.phase === "idle" || ev.id !== state.id) return keep(state);

  if (ev.type === "cancel") {
    const was = state.phase === "dragging";
    return { state: IDLE, effect: was ? "end" : "none", swallow: was };
  }
  if (ev.type === "up") {
    if (state.phase !== "dragging") return keep(IDLE);
    const samples = [...state.samples, { x: ev.x, y: ev.y, t: ev.t }];
    const play = ev.over || isFlick(samples, state.y0);
    return { state: IDLE, effect: play ? "drop" : "end", swallow: true };
  }

  // move
  if (state.phase === "settled") return keep(state);
  const samples = [...state.samples, { x: ev.x, y: ev.y, t: ev.t }].slice(-MAX_SAMPLES);
  if (state.phase === "pressed") {
    const intent = swipeIntent(ev.x - state.x0, ev.y - state.y0);
    if (intent === "undecided") return keep({ ...state, samples });
    if (intent !== "swipe") return keep({ phase: "settled", id: state.id });
    return { state: { ...state, phase: "dragging", samples }, effect: "begin", swallow: false };
  }
  // dragging: leaving the table column, or sliding back below where the press began, cancels.
  if (ev.outside || ev.y - state.y0 > SWIPE_LOCK_PX) return { state: { phase: "settled", id: state.id }, effect: "end", swallow: true };
  return { state: { ...state, samples }, effect: "drag", swallow: false };
}

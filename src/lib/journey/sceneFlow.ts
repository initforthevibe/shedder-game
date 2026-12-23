/**
 * The state machine of one dialogue scene (DEV-825), pure: which line is up, whether it has finished
 * typing, and how the scene ends. The component feeds it taps, finished-typing ticks and skips.
 */
export interface SceneState {
  line: number;
  /** The current line is fully shown. */
  complete: boolean;
}

export type SceneAction = "tap" | "typed" | "skip";
export type SceneEnd = { outcome: "finished" } | { outcome: "skipped"; line: number };

/** Typing pace (spec: about 40 characters a second). */
export const CHARS_PER_SECOND = 40;

/** How many characters of `text` show `elapsedMs` after a line began. */
export function visibleChars(text: string, elapsedMs: number, rate: number = CHARS_PER_SECOND): number {
  if (!(elapsedMs > 0)) return 0;
  return Math.min(text.length, Math.floor((elapsedMs * rate) / 1000));
}

export function initialScene(instant: boolean): SceneState {
  return { line: 0, complete: instant };
}

/**
 * One step. A tap while typing completes the line; a tap on a complete line goes to the next one, or ends the
 * scene on the last. `instant` (reduced motion) shows every new line whole. A skip ends it at once and
 * reports the line it was on.
 */
export function stepScene(
  state: SceneState,
  action: SceneAction,
  lineCount: number,
  instant: boolean,
): { state: SceneState; end: SceneEnd | null } {
  if (action === "skip") return { state, end: { outcome: "skipped", line: state.line } };
  if (action === "typed") return { state: state.complete ? state : { ...state, complete: true }, end: null };
  if (!state.complete) return { state: { ...state, complete: true }, end: null };
  if (state.line >= lineCount - 1) return { state, end: { outcome: "finished" } };
  return { state: { line: state.line + 1, complete: instant }, end: null };
}

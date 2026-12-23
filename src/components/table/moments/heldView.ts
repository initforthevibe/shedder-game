import { SHOWDOWN_RELEASE_AT } from "./showdown";
import type { ShowdownPhase } from "./ShowdownOverlay";

/**
 * Whether the table still draws the view from before the flip. The server resolves the flip
 * first, so the live view already shows its outcome; during the build-up the table must not.
 * The hold ends at SHOWDOWN_RELEASE_AT ("payoff": when the pay-off starts, "end": when it ends,
 * at which point the showdown is gone and `phase` is null).
 */
export function isHoldingView(input: { held: unknown; phase: ShowdownPhase | null | undefined }): boolean {
  const { held, phase } = input;
  if (held === null || held === undefined) return false;
  if (phase === "suspense") return true;
  return phase === "payoff" && SHOWDOWN_RELEASE_AT === "end";
}

/** The view the table draws: the held (pre-flip) view while a showdown holds, else the live one. */
export function pickDisplayView<T>(input: { live: T; held: T | null | undefined; phase: ShowdownPhase | null | undefined }): T {
  return isHoldingView(input) ? (input.held as T) : input.live;
}

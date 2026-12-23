/**
 * The action zone cue (DEV-669, spec docs/superpowers/specs/2026-11-20-action-zone-cue-design.md):
 * which of your own card zones gets the gold glow on your turn, and whether your cards dim while
 * you wait. Pure; `TableStage` feeds it and `MyPlace` / the hand wrapper only apply classes.
 */
export interface ActionCueInput {
  /** The game is in the plain turn phase (not swap, tax, game over). */
  turnPhase: boolean;
  /** It is your seat's turn. */
  myTurn: boolean;
  /** You are out of the game (or only watching). */
  out: boolean;
  /** A pop-up interrupt (slap, joker, nomination) is open: it owns the attention. */
  interrupt: boolean;
  /** A showdown, burn moment, stupid tax or game over holds the table. */
  held: boolean;
  handCount: number;
  faceUpCount: number;
  holeCount: number;
}

export type ActionZone = "hand" | "faceUp" | "hole";

export interface ActionCue {
  /** The zone to glow (your turn), or null. */
  zone: ActionZone | null;
  /** Your cards dim a little: another seat is on turn and nothing else needs you. */
  dim: boolean;
}

export const NO_CUE: ActionCue = { zone: null, dim: false };

export function actionCue(i: ActionCueInput): ActionCue {
  if (!i.turnPhase || i.out || i.held) return NO_CUE;
  if (i.interrupt) return NO_CUE;
  if (!i.myTurn) return { zone: null, dim: true };
  // Same order as the engine's currentZone: hand, then face-up, then face-down.
  const zone: ActionZone | null =
    i.handCount > 0 ? "hand" : i.faceUpCount > 0 ? "faceUp" : i.holeCount > 0 ? "hole" : null;
  return { zone, dim: false };
}

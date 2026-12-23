import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";

/**
 * Journey power-up keys (Block in the joker pop-up, Draw beside Pick up). Both show only when the
 * engine's legal actions say so; live tables never have power-ups, so they never show there.
 */

/** Draw shows on your turn in the turn phase when `legal.canExtraDraw` (which implies nothing is playable). */
export function showsDrawKey(view: GameView, legal: LegalActions, isMyTurn: boolean): boolean {
  return view.phase === "turn" && isMyTurn && legal.canExtraDraw === true;
}

/** "Draw (N)", N = the draws you have left. */
export function drawLabel(view: Pick<GameView, "myPowerUps">): string {
  return view.myPowerUps ? `Draw (${view.myPowerUps.draws})` : "Draw";
}

/** "Block (N)", N = the blockers you have left. */
export function blockLabel(view: Pick<GameView, "myPowerUps">): string {
  return view.myPowerUps ? `Block (${view.myPowerUps.blockers})` : "Block";
}

/**
 * Pick up keeps its spot for the whole turn in a power-up game: on your turn with a pick-up
 * available and `myPowerUps` set (it stays set for the game, even at 0 draws), the slot beside
 * Pick up is reserved, so spending the last Draw (or an empty deck) never re-centres Pick up.
 * Games without power-ups (`myPowerUps` null: all live and practice games) are untouched.
 */
export function reservesDrawSlot(view: Pick<GameView, "phase" | "myPowerUps">, legal: Pick<LegalActions, "canPickUp">, isMyTurn: boolean): boolean {
  return view.phase === "turn" && isMyTurn && legal.canPickUp && view.myPowerUps != null;
}

/**
 * What the key slot beside Pick up shows: a selection wins (Play, as in a game without power-ups, so
 * a player on an Expert table who picks a card still gets Play), otherwise Draw when it is legal,
 * otherwise an empty slot. Pick up never moves and the reserved width is unchanged.
 */
export function slotKeyFor(view: GameView, legal: LegalActions, isMyTurn: boolean, hasSelection: boolean): "draw" | "play" | null {
  if (hasSelection && isMyTurn) return "play";
  return showsDrawKey(view, legal, isMyTurn) ? "draw" : null;
}

import type { Card } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";

export type CardZone = "hand" | "faceUp";
export interface CardRuleContext {
  legal: LegalActions;
  /** True once the viewer's hand is empty (face-up cards are then the active zone). */
  handEmpty: boolean;
}

/**
 * Copied from MyHandFan (hand: allowAnyCard || playable) and MyTableau
 * (face-up: (allowAnyCard && hand empty) || playable).
 */
export function isSelectable(cardId: string, zone: CardZone, ctx: CardRuleContext): boolean {
  const { legal, handEmpty } = ctx;
  const playable = legal.playableCardIds.includes(cardId);
  if (zone === "hand") return legal.allowAnyCard || playable;
  return (legal.allowAnyCard && handEmpty) || playable;
}

/** The "playable" highlight (MyHandFan: !allowAnyCard && playable); never shown when legality is hidden. */
export function isMarkedPlayable(cardId: string, ctx: CardRuleContext): boolean {
  return !ctx.legal.allowAnyCard && ctx.legal.playableCardIds.includes(cardId);
}

/** Dimmed when something is playable but this card is not (never when any card may be chosen). */
export function isDimmed(cardId: string, _zone: CardZone, ctx: CardRuleContext): boolean {
  const { legal } = ctx;
  return !legal.allowAnyCard && !legal.playableCardIds.includes(cardId) && legal.playableCardIds.length > 0;
}

/**
 * The selected ids the table DRAWS as selected, in selection order: what Play sends. One
 * rule feeds the hand row, your table cards and the action bar, so the Play label and what
 * is sent can never differ from what is drawn (a pick that survived a turn change but is
 * not selectable now is drawn plain, so it is ignored here too):
 * - a hand card counts while the hand zone is open and `isSelectable(id, "hand")`;
 * - a face-up card counts while the face-up zone is open and `isSelectable(id, "faceUp")`.
 *   That includes a hand that still has cards: the engine's Rule A adds same-rank face-up
 *   cards to `playableCardIds` when the whole hand is one playable rank, so hand and table
 *   cards go out in one move.
 * - an id in neither zone is dropped.
 * `zones` lets the caller close a zone (the stage: hand only on your turn in the turn phase,
 * face-up never in the swap phase); both are open by default.
 */
export function drawnSelection(
  selected: string[],
  hand: Card[],
  faceUp: Card[],
  ctx: CardRuleContext,
  zones: { hand: boolean; faceUp: boolean } = { hand: true, faceUp: true },
): string[] {
  const out: string[] = [];
  for (const id of selected) {
    if (hand.some((c) => c.id === id)) {
      if (zones.hand && isSelectable(id, "hand", ctx)) out.push(id);
      continue;
    }
    if (faceUp.some((c) => c.id === id) && zones.faceUp && isSelectable(id, "faceUp", ctx)) out.push(id);
  }
  return out;
}

/**
 * Same-rank selection (GameTableView.toggleCard): tapping a selected card deselects it;
 * otherwise keep the selected cards of the tapped card's rank and add it. `pool` is the
 * hand plus face-up cards. Unknown ids leave the selection unchanged.
 */
export function nextSelection(selected: string[], cardId: string, pool: Card[]): string[] {
  if (selected.includes(cardId)) return selected.filter((x) => x !== cardId);
  const card = pool.find((c) => c.id === cardId);
  if (!card) return selected;
  const sameRank = selected.filter((sid) => pool.find((c) => c.id === sid)?.rank === card.rank);
  return [...sameRank, cardId];
}

/** Drops ids that are no longer in the hand or face-up cards. */
export function pruneSelection(selected: string[], pool: Card[]): string[] {
  const ids = new Set(pool.map((c) => c.id));
  const kept = selected.filter((id) => ids.has(id));
  return kept.length === selected.length ? selected : kept;
}

import type { Card } from "@/engine/types";
import { nextSelection } from "./cardRules";

/** How far (px) the pointer must move before a press on a card becomes a drag. Under it, the press is a click. */
export const DRAG_THRESHOLD_PX = 6;

/** How far outside the pile's box (px) a release still counts as on the pile. */
export const DROP_MARGIN_PX = 24;

/**
 * The selection a drag starts with. A drag behaves like a click that then plays, and the selection changes
 * at drag start (once the threshold is passed), not at the drop:
 * - the grabbed card is already selected: the selection is dragged unchanged (never deselected);
 * - nothing selected: the grabbed card (or, for a grouped stack, the whole stack) becomes the selection;
 * - unselected and of the same rank as the selection: it joins it;
 * - unselected and of another rank: the old selection is dropped and it becomes the only one.
 * `selection` is what the table draws as selected (what Play sends); `pool` is hand plus face-up cards (the
 * same-rank rule of `nextSelection`); `stackIds` are the cards of a grouped hand stack the button stands for.
 * Returns null when no drag may start (the card is not selectable). Whether a card is playable is never read
 * here: `canSelect` is the table's own rule, so a dimmed Beginner card does not drag and an Expert card does.
 */
export function dragSelection(input: {
  cardId: string;
  selection: string[];
  pool: Card[];
  canSelect: (id: string) => boolean;
  stackIds?: string[];
}): string[] | null {
  const { cardId, selection, pool, canSelect, stackIds } = input;
  if (!pool.some((c) => c.id === cardId) || !canSelect(cardId)) return null;
  if (selection.includes(cardId)) return selection;
  const ids = stackIds && stackIds.length > 1 ? [cardId, ...stackIds.filter((id) => id !== cardId && canSelect(id))] : [cardId];
  let next = selection;
  for (const id of ids) if (!next.includes(id)) next = nextSelection(next, id, pool);
  return next;
}

/**
 * What a drop plays: the ids grabbed at drag start, carried through the drag session (never read back from
 * React state, which a quick flick can outrun). Returns them when every one is still in your hand or face-up
 * cards and still selectable; otherwise null, so the drop plays nothing rather than a partial set.
 */
export function filterDropIds(input: { ids: string[]; pool: Card[]; canSelect: (id: string) => boolean }): string[] | null {
  const { ids, pool, canSelect } = input;
  if (ids.length === 0) return null;
  return ids.every((id) => pool.some((c) => c.id === id) && canSelect(id)) ? ids : null;
}

/** Is the point on the pile: inside its box, or within `margin` px (24 by default) of it. */
export function isDrop(input: {
  x: number;
  y: number;
  rect: { left: number; top: number; right: number; bottom: number };
  margin?: number;
}): boolean {
  const { x, y, rect, margin = DROP_MARGIN_PX } = input;
  return x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin;
}

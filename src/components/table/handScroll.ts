/*
 * Pure rules for the desktop hand row and the keyboard (no React, no DOM), so they are unit
 * tested. The row's previous / next buttons, the mouse wheel and the Escape key use them.
 */

/** Where the row scrolls to when the previous (-1) or next (1) button is pressed: `cards` steps (3 by default), clamped. */
export function nudgeTarget(input: {
  scrollLeft: number;
  step: number;
  maxScroll: number;
  direction: -1 | 1;
  cards?: number;
}): number {
  const { scrollLeft, step, maxScroll, direction, cards = 3 } = input;
  const target = scrollLeft + direction * cards * step;
  return Math.max(0, Math.min(Math.max(0, maxScroll), target));
}

/** The sideways distance a wheel event stands for: `deltaX` when it dominates, else `deltaY`; 0 when both are 0. */
export function wheelDelta(e: { deltaX: number; deltaY: number; shiftKey: boolean }): number {
  // Shift + wheel already arrives as deltaX in the browsers that swap the axis, so it needs no case of its own.
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  return d === 0 ? 0 : d;
}

/** Escape clears the selection only when something is selected and nothing else owns the key. */
export function shouldClearOnEscape(input: {
  selectionCount: number;
  sheetOpen: boolean;
  popupNeedsYou: boolean;
  inTextField: boolean;
}): boolean {
  return input.selectionCount > 0 && !input.sheetOpen && !input.popupNeedsYou && !input.inTextField;
}

/** A pop-up that needs you takes focus when it appears, but never while you are typing (chat). */
export function shouldFocusPopup(input: { needsAction: boolean; inTextField: boolean }): boolean {
  return input.needsAction && !input.inTextField;
}

/** True when this element is a place the player types in. */
export function isTextField(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset", "range", "file", "image"].includes(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

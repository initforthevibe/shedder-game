export interface HandLayoutInput {
  count: number;
  rowWidth: number;
  cardWidth: number;
  /** Least width of each card that stays visible and tappable. */
  minVisible?: number;
}

export interface HandLayout {
  /** Distance between the left edges of neighbouring cards. */
  step: number;
  scrolls: boolean;
  contentWidth: number;
}

/**
 * Cards fit without scrolling while cardWidth + (count - 1) * step <= rowWidth with
 * step >= minVisible. The step never exceeds cardWidth + 8 (a small gap). Otherwise
 * every card shows minVisible and the row scrolls sideways.
 */
export function handLayout({ count, rowWidth, cardWidth, minVisible = 44 }: HandLayoutInput): HandLayout {
  const maxStep = cardWidth + 8;
  if (count <= 1) {
    return { step: maxStep, scrolls: false, contentWidth: count === 1 ? cardWidth : 0 };
  }
  if (!Number.isFinite(rowWidth) || rowWidth <= 0) {
    // Not measured yet: do not flash the scroll UI.
    return { step: maxStep, scrolls: false, contentWidth: cardWidth + (count - 1) * maxStep };
  }
  const fitStep = Math.floor((rowWidth - cardWidth) / (count - 1));
  if (fitStep >= minVisible) {
    const step = Math.min(fitStep, maxStep);
    return { step, scrolls: false, contentWidth: cardWidth + (count - 1) * step };
  }
  return { step: minVisible, scrolls: true, contentWidth: cardWidth + (count - 1) * minVisible };
}

/** How many cards have their tappable strip (the part not covered by the next card) fully past the right edge. */
export function hiddenRight(input: {
  count: number;
  step: number;
  cardWidth: number;
  rowWidth: number;
  scrollLeft: number;
}): number {
  const { count, step, rowWidth, scrollLeft } = input;
  if (!Number.isFinite(rowWidth) || rowWidth <= 0) return 0;
  // A strip that starts exactly at the right edge counts as hidden (>=).
  const rightEdge = Math.max(0, scrollLeft) + rowWidth;
  let hidden = 0;
  for (let i = 0; i < count; i++) {
    if (i * step >= rightEdge) hidden++;
  }
  return Math.min(hidden, count);
}

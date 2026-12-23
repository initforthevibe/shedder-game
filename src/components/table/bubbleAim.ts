/*
 * Where a seat reaction bubble sits along its main axis and where its tail points, as pure numbers
 * (FeltSeatReaction measures, this decides). The tail tip must sit on the avatar's centre line: its
 * horizontal centre for a bubble above or below, its vertical centre for one beside it.
 */

/** The tail keeps this far from the bubble's ends, clear of its rounded corners (16px radius, a 12px square turned 45 degrees). */
export const TAIL_MARGIN = 18;

/**
 * A bubble above or below the character. `natural`: its left edge from the seat's lean; `width`: its
 * width; `target`: the avatar's horizontal centre; `min` / `max`: the table column's usable edges.
 * Returns the bubble's left edge and the tail's offset from that edge. The bubble keeps its lean
 * unless the tail would have to leave the bubble's straight edge: then it moves just enough toward
 * the avatar (still inside the column). The tail is clamped to the bubble.
 */
export function aimAcross(o: { natural: number; width: number; target: number; min: number; max: number }): { left: number; tail: number } {
  const lo = o.min;
  const hi = Math.max(o.min, o.max - o.width);
  const clamp = (x: number) => Math.min(Math.max(x, lo), hi);
  let left = clamp(o.natural);
  const t = o.target - left;
  if (t > o.width - TAIL_MARGIN) left = clamp(left + t - (o.width - TAIL_MARGIN));
  else if (t < TAIL_MARGIN) left = clamp(left - (TAIL_MARGIN - t));
  const tail = Math.min(Math.max(o.target - left, TAIL_MARGIN), Math.max(TAIL_MARGIN, o.width - TAIL_MARGIN));
  return { left, tail };
}

/** A bubble beside the character (vertically centred on its slot): the tail's offset from the bubble's top. */
export function aimSide(o: { top: number; height: number; target: number }): number {
  return Math.min(Math.max(o.target - o.top, TAIL_MARGIN), Math.max(TAIL_MARGIN, o.height - TAIL_MARGIN));
}

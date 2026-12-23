import { laneLimit, type Box } from "./laneSpot";

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
};

/** What the lane needs from the page, in viewport pixels (see `laneSpot.ts`). */
export interface LaneBoxes {
  anchor: Box;
  pile: Box;
  col: Box;
  /** Bottom edge of the across seat (or the top of the table): how far up the lane may reach. */
  limit: number;
}

/**
 * Measures the deck-and-pile row (`[data-lane-anchor]`), the pile card (`[data-pile]`), the table
 * column and the seats above the piles, inside `root` (the table column). Null when the table has
 * no piles on screen (the style guide's stage, a test): callers then keep the old layout.
 */
export function measureLane(root: Element | null): LaneBoxes | null {
  const col = root?.closest("[data-table-col]") ?? root;
  if (!col) return null;
  const anchorEl = col.querySelector("[data-lane-anchor]");
  const pileEl = col.querySelector("[data-pile]");
  if (!anchorEl || !pileEl) return null;
  const colBox = boxOf(col);
  const anchor = boxOf(anchorEl);
  const seats = [...col.querySelectorAll("[data-seat-slot]")].map(boxOf);
  return { anchor, pile: boxOf(pileEl), col: colBox, limit: laneLimit(seats, anchor, colBox.top) };
}

/**
 * The message lane (DEV-567): one small strip of the felt, centred over the deck and the pile,
 * where the card-tip banner and the stickers (call-outs, "Eat shit!", the mystery card's name)
 * show, so the pile and the counters stay readable. Pure geometry; the components measure the
 * boxes (viewport pixels) and apply the result. Concept: artifact "Card tip banner concept".
 */

export type Box = { left: number; right: number; top: number; bottom: number };

/** Space between the lane and the top of the deck and pile (a banner's tail fills it). */
export const LANE_GAP = 8;
/** Free height the full-size lane needs above the piles: a 50px banner, the gap and some air. */
export const LANE_NEED = 66;
/** The banner's width, full size and compact; never wider than the table column allows. */
export const BANNER_W = { normal: 272, compact: 232 } as const;
const MARGIN = 12;
const TAIL_INSET = 22;

/**
 * The lowest bottom edge of the seats above the piles (the across seat), or `fallback` (the top
 * of the table) when none sits there. A seat counts when it overlaps the piles' x span and its
 * centre is above their top; the side seats sit level with the piles, so they never count.
 */
export function laneLimit(seats: readonly Box[], anchor: Box, fallback: number): number {
  let limit = fallback;
  for (const s of seats) {
    const overlapsX = s.right > anchor.left && s.left < anchor.right;
    if (overlapsX && (s.top + s.bottom) / 2 < anchor.top) limit = Math.max(limit, s.bottom);
  }
  return limit;
}

/** True when the free band above the piles is too short for the full-size lane (small phones). */
export function laneCompact(anchorTop: number, limit: number): boolean {
  return anchorTop - limit < LANE_NEED;
}

export type BannerSpot = {
  left: number;
  width: number;
  /** Distance from the viewport's bottom edge to the banner's bottom edge. */
  bottom: number;
  /** The tail's centre, from the banner's left edge: it points at the pile card. */
  tailX: number;
  compact: boolean;
};

/**
 * Where the tip banner goes: centred over the deck and pile (`anchor`), its bottom edge a gap above
 * them, kept inside the table column with a 12px margin, the tail pointing at the pile card.
 */
export function bannerSpot(a: { anchor: Box; pile: Box; col: Box; limit: number; viewportH: number }): BannerSpot {
  const compact = laneCompact(a.anchor.top, a.limit);
  const width = Math.max(160, Math.min(BANNER_W[compact ? "compact" : "normal"], a.col.right - a.col.left - 2 * MARGIN));
  const centre = (a.anchor.left + a.anchor.right) / 2;
  const minLeft = a.col.left + MARGIN;
  const left = Math.min(Math.max(minLeft, a.col.right - MARGIN - width), Math.max(minLeft, centre - width / 2));
  const pileX = (a.pile.left + a.pile.right) / 2;
  const tailX = Math.min(width - TAIL_INSET, Math.max(TAIL_INSET, pileX - left));
  return { left, width, bottom: a.viewportH - (a.anchor.top - LANE_GAP), tailX, compact };
}

/**
 * Where a sticker lane's bottom edge sits inside a container (the felt): the distance from the
 * container's bottom edge up to a gap above the piles.
 */
export function laneBottom(containerBottom: number, anchorTop: number): number {
  return containerBottom - (anchorTop - LANE_GAP);
}

/** The pile card's top-right corner, relative to a container, where the burst and stamp sit. */
export function pileCorner(pile: Box, container: Box): { x: number; y: number } {
  return { x: pile.right - container.left, y: pile.top - container.top };
}

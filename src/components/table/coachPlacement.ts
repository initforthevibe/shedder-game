/**
 * Where a coach balloon goes, from its target's box (viewport pixels): right above the target
 * with the tail pointing down at it, or right below a target in the top part of the screen (the
 * menu button) with the tail pointing up. Kept inside the table column with a 12px margin; the
 * tail stays off the rounded corners. Pure, tested; `CoachBalloon` measures and applies it.
 */

type Box = { left: number; right: number; top: number; bottom: number };

export const BALLOON_MAX_W = 300;
/** Space between the target and the balloon's edge; the tail fills it. */
export const BALLOON_GAP = 14;
const MARGIN = 12;
const TAIL_INSET = 26;

export type BalloonPlacement = {
  side: "above" | "below";
  left: number;
  width: number;
  /** `bottom` (distance from the viewport's bottom) when above, `top` when below. */
  top?: number;
  bottom?: number;
  /** Tail centre, from the balloon's left edge. */
  tailX: number;
};

/**
 * The box a tip about your hand aims at: the hand row's x span, with its top edge at the top
 * of the controls area (status line + action bar), so the balloon sits right above the controls
 * (never over Pick up or Play) and its tail points down towards the hand.
 */
export function handTargetBox(hand: Box, controls: Box): Box {
  return { left: hand.left, right: hand.right, top: controls.top, bottom: controls.top };
}

export function placeBalloon(target: Box, column: Box, viewportH: number): BalloonPlacement {
  const width = Math.max(160, Math.min(BALLOON_MAX_W, column.right - column.left - 2 * MARGIN));
  const cx = (target.left + target.right) / 2;
  const cy = (target.top + target.bottom) / 2;
  const minLeft = column.left + MARGIN;
  const maxLeft = Math.max(minLeft, column.right - MARGIN - width);
  const left = Math.min(maxLeft, Math.max(minLeft, cx - width / 2));
  const tailX = Math.min(width - TAIL_INSET, Math.max(TAIL_INSET, cx - left));
  if (cy < viewportH * 0.4) {
    return { side: "below", left, width, top: target.bottom + BALLOON_GAP, tailX };
  }
  return { side: "above", left, width, bottom: viewportH - target.top + BALLOON_GAP, tailX };
}

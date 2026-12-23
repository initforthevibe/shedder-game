import type { SeatPosition } from "./seatLayout";

/*
 * Where the "nominated" pointing hand sits around a seat's avatar, as pure numbers.
 *
 * `angle` is the direction the index finger points, in degrees clockwise from pointing right
 * (screen coordinates, y down). The fingertip touches the avatar ring at the point straight
 * "behind" that direction (`anchor`, in % of the avatar box), so the hand always sits outside the
 * ring and points at its centre.
 *
 * Per seat (measured in a real practice game at 320x568, 375x812, 375x600 and desktop: the hand
 * must keep off the deck, the pile, the cards, the name and the across seat's cards):
 * - bottom (you): from above-right, pointing down-left (your table cards are to the right).
 * - left / right: from the outer top corner, pointing steeply down at the avatar (left: from the
 *   upper left, right: the mirror). The centre side (pointing left or right) puts the hand on the
 *   deck, the pile or the across seat's cards on a phone; the outer top corner is free felt.
 * - across: from the left, pointing right (the felt's top-left corner is free; the name is below
 *   and its cards to the right).
 */
export interface PointerPlacement {
  angle: number;
  anchor: { x: number; y: number };
  /** Pointing leftward the hand is mirrored along its finger (not turned upside down), so the thumb stays on top. */
  flip: boolean;
}

/**
 * `bottomLeft`: your own place in a joker stand-off (you will eat), the mirror of `bottom`: from
 * above-left, pointing down-right, so the hand keeps off your table cards (a face-up joker you may
 * counter with sits to the right of your avatar). Desktop: its "Will eat shit" stamp sits lower
 * down on the left. `bottomLeftLow` is the phone's (no stamp there): a flatter 30 degrees, so on a
 * 320x568 phone the hand stays under the left seat's table cards.
 */
export type PointerSpot = SeatPosition | "bottomLeft" | "bottomLeftLow";

const ANGLE: Record<PointerSpot, number> = {
  bottom: 140,
  bottomLeft: 40,
  bottomLeftLow: 30,
  left: 70,
  right: 110,
  across: 0,
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The ring point a hand pointing at `angle` touches (the ring is the circle of radius 50 around (50, 50)). */
export function anchorFor(angle: number): { x: number; y: number } {
  const a = (angle * Math.PI) / 180;
  return { x: round1(50 - 50 * Math.cos(a)) + 0, y: round1(50 - 50 * Math.sin(a)) + 0 };
}

export function pointerFor(position: PointerSpot): PointerPlacement {
  const angle = ANGLE[position];
  return { angle, anchor: anchorFor(angle), flip: Math.cos((angle * Math.PI) / 180) < 0 };
}

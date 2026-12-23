export type SeatPosition = "bottom" | "left" | "across" | "right";

/**
 * Places seats around the phone table. You sit at the bottom; the others follow
 * clockwise by engine seat order: k = (seat - mySeat + n) % n.
 *   n=4: k1 left, k2 across, k3 right    n=3: k1 left, k2 right    n=2: k1 across
 * A spectator (mySeat null, negative or out of range) sees seat 0 at the bottom. More than four seats is
 * not supported by this layout and returns an empty list (the table shows a "too many players" screen instead).
 */
export function placeSeats(
  seatCount: number,
  mySeat: number | null,
): { seat: number; position: SeatPosition }[] {
  const n = seatCount;
  if (n < 1 || n > 4) return [];
  const me = mySeat !== null && Number.isInteger(mySeat) && mySeat >= 0 && mySeat < n ? mySeat : 0;
  const byOffset: Record<number, SeatPosition[]> = {
    1: [],
    2: ["across"],
    3: ["left", "right"],
    4: ["left", "across", "right"],
  };
  const others = byOffset[n];
  const out: { seat: number; position: SeatPosition }[] = [];
  for (let seat = 0; seat < n; seat++) {
    const k = (seat - me + n) % n;
    out.push({ seat, position: k === 0 ? "bottom" : others[k - 1] });
  }
  return out;
}

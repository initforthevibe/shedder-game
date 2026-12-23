import { describe, expect, test } from "vitest";
import { TAIL_MARGIN, aimAcross, aimSide } from "../bubbleAim";

describe("aimAcross", () => {
  test("a centred bubble over the avatar: tail in the middle, no move", () => {
    expect(aimAcross({ natural: 60, width: 96, target: 108, min: 8, max: 367 })).toEqual({ left: 60, tail: 48 });
  });

  test("your place, 375 wide: the bubble keeps its lean and the tail moves under the avatar's centre", () => {
    // Avatar 82..134 (centre 108); lean end: right edge 8px in from 134.
    expect(aimAcross({ natural: 134 - 8 - 96, width: 96, target: 108, min: 8, max: 367 })).toEqual({ left: 30, tail: 78 });
  });

  test("your place, 320 wide: the tail would reach the corner, so the bubble moves right just enough", () => {
    // Avatar 60..100 (centre 80), bubble 80 wide: lean end puts it at 12..92 (tail 68 > 62).
    expect(aimAcross({ natural: 100 - 8 - 80, width: 80, target: 80, min: 8, max: 312 })).toEqual({ left: 18, tail: 62 });
  });

  test("a left-leaning bubble moves left when the avatar centre is too near its left end", () => {
    expect(aimAcross({ natural: 27, width: 80, target: 39, min: 8, max: 312 })).toEqual({ left: 21, tail: TAIL_MARGIN });
  });

  test("the table column wins over the aim: the tail clamps inside the bubble", () => {
    const r = aimAcross({ natural: 0, width: 80, target: 4, min: 8, max: 312 });
    expect(r).toEqual({ left: 8, tail: TAIL_MARGIN });
    const s = aimAcross({ natural: 240, width: 80, target: 311, min: 8, max: 312 });
    expect(s).toEqual({ left: 232, tail: 80 - TAIL_MARGIN });
  });
});

describe("aimSide", () => {
  test("points at the avatar's vertical centre", () => {
    expect(aimSide({ top: 100, height: 108, target: 154 })).toBe(54);
    expect(aimSide({ top: 100, height: 108, target: 150 })).toBe(50);
  });
  test("clamps to the bubble's straight edge", () => {
    expect(aimSide({ top: 100, height: 108, target: 90 })).toBe(TAIL_MARGIN);
    expect(aimSide({ top: 100, height: 108, target: 300 })).toBe(108 - TAIL_MARGIN);
  });
});

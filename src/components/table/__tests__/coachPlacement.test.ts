import { describe, expect, test } from "vitest";
import { BALLOON_GAP, BALLOON_MAX_W, handTargetBox, placeBalloon } from "../coachPlacement";

// A 375x812 phone: the table column is the full width.
const col = { left: 0, right: 375, top: 0, bottom: 812 };

describe("handTargetBox: tips about your hand sit above the controls, never over Play", () => {
  test("x from the hand row, top from the controls area", () => {
    const hand = { left: 100, right: 380, top: 900, bottom: 1010 };
    const controls = { left: 0, right: 480, top: 700, bottom: 1060 };
    expect(handTargetBox(hand, controls)).toEqual({ left: 100, right: 380, top: 700, bottom: 700 });
  });
  test("placed above the controls, tail on the hand's centre", () => {
    const box = handTargetBox({ left: 100, right: 380, top: 900, bottom: 1010 }, { left: 0, right: 480, top: 700, bottom: 1060 });
    const p = placeBalloon(box, { left: 0, right: 480, top: 0, bottom: 1060 }, 1060);
    expect(p.side).toBe("above");
    expect(p.bottom).toBe(1060 - 700 + BALLOON_GAP); // its bottom edge clears the controls
    expect(p.left + p.tailX).toBe(240);
  });
});

describe("placeBalloon", () => {
  test("your table cards (bottom of the felt): right above them, centred, tail on their centre", () => {
    const cards = { left: 120, right: 340, top: 560, bottom: 650 };
    const p = placeBalloon(cards, col, 812);
    expect(p.side).toBe("above");
    expect(p.bottom).toBe(812 - 560 + BALLOON_GAP);
    expect(p.width).toBe(BALLOON_MAX_W);
    expect(p.left + p.tailX).toBeCloseTo(230); // tail tip under the cards' centre
  });
  test("the menu button (top right): below it, kept inside the column, tail as far right as allowed", () => {
    const menu = { left: 318, right: 362, top: 6, bottom: 50 };
    const p = placeBalloon(menu, col, 812);
    expect(p.side).toBe("below");
    expect(p.top).toBe(50 + BALLOON_GAP);
    expect(p.left + p.width).toBeLessThanOrEqual(375 - 12);
    expect(p.tailX).toBeLessThanOrEqual(p.width - 26);
  });
  test("a control at the bottom left (sort chips): above, left edge at the margin", () => {
    const chips = { left: 12, right: 80, top: 640, bottom: 684 };
    const p = placeBalloon(chips, col, 812);
    expect(p.side).toBe("above");
    expect(p.left).toBe(12);
    expect(p.left + p.tailX).toBe(46); // on the chips' centre, already clear of the corner
    // A target hard against the edge: the tail stops short of the rounded corner.
    expect(placeBalloon({ left: 0, right: 10, top: 640, bottom: 684 }, col, 812).tailX).toBe(26);
  });
  test("a 320px phone: the balloon narrows to fit the column", () => {
    const p = placeBalloon({ left: 100, right: 220, top: 400, bottom: 480 }, { left: 0, right: 320, top: 0, bottom: 568 }, 568);
    expect(p.width).toBe(296);
    expect(p.left).toBe(12);
  });
  test("desktop: stays inside the 760px table column, not the whole window", () => {
    const column = { left: 200, right: 960, top: 0, bottom: 900 };
    const p = placeBalloon({ left: 210, right: 250, top: 820, bottom: 860 }, column, 900);
    expect(p.left).toBe(212);
  });
});

import { describe, expect, test } from "vitest";
import { BANNER_W, LANE_GAP, LANE_NEED, bannerSpot, laneBottom, laneCompact, laneLimit, pileCorner, type Box } from "../laneSpot";

const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });

// The 375 x 812 phone: column 0..375, deck + pile row from x 119.5, top at y 202; across seat to y 112.
const col = box(0, 0, 375, 812);
const anchor = box(119.5, 202, 136, 88 + 20);
const pile = box(193.5, 202, 62, 88);
const across = box(140, 20, 96, 92);
const sideLeft = box(6, 190, 80, 80);

describe("laneLimit", () => {
  test("takes the across seat's bottom, not the side seats", () => {
    expect(laneLimit([across, sideLeft], anchor, 0)).toBe(112);
  });
  test("falls back to the top when nothing sits above the piles", () => {
    expect(laneLimit([sideLeft], anchor, 24)).toBe(24);
    expect(laneLimit([], anchor, 24)).toBe(24);
  });
});

describe("laneCompact", () => {
  test("tall phone: 90px free, full size", () => {
    expect(laneCompact(202, 112)).toBe(false);
  });
  test("small phone: no band, compact", () => {
    expect(laneCompact(98, 78)).toBe(true);
  });
  test("exactly the need still fits", () => {
    expect(laneCompact(112 + LANE_NEED, 112)).toBe(false);
    expect(laneCompact(112 + LANE_NEED - 1, 112)).toBe(true);
  });
});

describe("bannerSpot", () => {
  test("centred over the deck and pile, a gap above them, tail on the pile card", () => {
    const s = bannerSpot({ anchor, pile, col, limit: 112, viewportH: 812 });
    expect(s.compact).toBe(false);
    expect(s.width).toBe(BANNER_W.normal);
    expect(s.left + s.width / 2).toBeCloseTo(187.5, 5);
    expect(s.bottom).toBe(812 - (202 - LANE_GAP));
    expect(s.left + s.tailX).toBeCloseTo(224.5, 5);
  });
  test("compact on a short band, and kept inside the column with a margin", () => {
    const narrow = box(0, 0, 320, 568);
    const a = box(100, 98, 120, 80);
    const s = bannerSpot({ anchor: a, pile: box(150, 98, 44, 62), col: narrow, limit: 78, viewportH: 568 });
    expect(s.compact).toBe(true);
    expect(s.width).toBe(BANNER_W.compact);
    expect(s.left).toBeGreaterThanOrEqual(12);
    expect(s.left + s.width).toBeLessThanOrEqual(320 - 12);
  });
  test("a very narrow column shrinks the banner instead of overflowing", () => {
    const s = bannerSpot({ anchor: box(60, 200, 60, 80), pile: box(90, 200, 30, 50), col: box(0, 0, 200, 600), limit: 100, viewportH: 600 });
    expect(s.width).toBe(176);
    expect(s.left).toBe(12);
  });
  test("the tail stays off the rounded corners", () => {
    const s = bannerSpot({ anchor, pile: box(0, 202, 1, 88), col, limit: 112, viewportH: 812 });
    expect(s.tailX).toBe(22);
  });
});

describe("laneBottom and pileCorner", () => {
  test("lane bottom is measured up from the container's bottom", () => {
    expect(laneBottom(538, 202)).toBe(538 - 194);
  });
  test("the pile corner is relative to the container", () => {
    expect(pileCorner(pile, box(10, 20, 375, 538))).toEqual({ x: 255.5 - 10, y: 202 - 20 });
  });
});

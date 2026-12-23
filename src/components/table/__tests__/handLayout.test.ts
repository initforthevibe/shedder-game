import { expect, test } from "vitest";
import { handLayout, hiddenRight } from "../handLayout";

const W = 64;
for (const rowWidth of [370, 355]) {
  test(`row ${rowWidth}: counts 1, 3, 7 fit; 8 and 12 scroll`, () => {
    for (const count of [1, 3, 7]) {
      const l = handLayout({ count, rowWidth, cardWidth: W });
      expect(l.scrolls).toBe(false);
      expect(l.contentWidth).toBeLessThanOrEqual(rowWidth);
      if (count > 1) expect(l.step).toBeGreaterThanOrEqual(44);
      expect(l.step).toBeLessThanOrEqual(W + 8);
    }
    for (const count of [8, 12]) {
      const l = handLayout({ count, rowWidth, cardWidth: W });
      expect(l).toEqual({ step: 44, scrolls: true, contentWidth: W + (count - 1) * 44 });
    }
  });
}
test("few cards never spread wider than a small gap", () => {
  expect(handLayout({ count: 2, rowWidth: 370, cardWidth: W }).step).toBe(72);
});
test("minVisible is configurable", () => {
  expect(handLayout({ count: 8, rowWidth: 370, cardWidth: W, minVisible: 40 }).scrolls).toBe(false);
});

test("hiddenRight counts cards past the right edge", () => {
  const base = { count: 12, step: 44, cardWidth: W, rowWidth: 370 };
  // card i starts at 44 i; hidden when 44 i >= 370 -> i >= 9 -> cards 9, 10, 11
  expect(hiddenRight({ ...base, scrollLeft: 0 })).toBe(3);
  expect(hiddenRight({ ...base, scrollLeft: 44 })).toBe(2);
});
test("hiddenRight is 0 at the far end", () => {
  const { contentWidth } = handLayout({ count: 12, rowWidth: 370, cardWidth: W });
  expect(hiddenRight({ count: 12, step: 44, cardWidth: W, rowWidth: 370, scrollLeft: contentWidth - 370 })).toBe(0);
});

test("pins the step for 7 cards", () => {
  expect(handLayout({ count: 7, rowWidth: 370, cardWidth: W }).step).toBe(51);
  expect(handLayout({ count: 7, rowWidth: 355, cardWidth: W }).step).toBe(48);
});
test("an unmeasured row (0, negative, NaN, Infinity) does not scroll", () => {
  for (const rowWidth of [0, -10, NaN, Infinity]) {
    expect(handLayout({ count: 7, rowWidth, cardWidth: W })).toEqual({ step: W + 8, scrolls: false, contentWidth: W + 6 * (W + 8) });
  }
});
test("hiddenRight clamps a negative scroll and handles a non-scrolling row", () => {
  const base = { count: 12, step: 44, cardWidth: W, rowWidth: 370 };
  expect(hiddenRight({ ...base, scrollLeft: -50 })).toBe(3);
  expect(hiddenRight({ ...base, rowWidth: 0, scrollLeft: 0 })).toBe(0);
  expect(hiddenRight({ ...base, scrollLeft: 1e6 })).toBe(0);
});
test("a strip that starts exactly at the right edge is hidden", () => {
  // card i starts at 44 i; right edge 352 = 44 * 8 -> cards 8..11 are hidden
  expect(hiddenRight({ count: 12, step: 44, cardWidth: W, rowWidth: 352, scrollLeft: 0 })).toBe(4);
  expect(hiddenRight({ count: 12, step: 44, cardWidth: W, rowWidth: 353, scrollLeft: 0 })).toBe(3);
});

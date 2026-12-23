import { expect, test } from "vitest";
import { nudgeTarget, shouldClearOnEscape, shouldFocusPopup, wheelDelta } from "../handScroll";

test("nudge moves three cards by default and clamps at both ends", () => {
  const base = { step: 52, maxScroll: 400 };
  expect(nudgeTarget({ ...base, scrollLeft: 0, direction: 1 })).toBe(156);
  expect(nudgeTarget({ ...base, scrollLeft: 156, direction: -1 })).toBe(0);
  expect(nudgeTarget({ ...base, scrollLeft: 300, direction: 1 })).toBe(400);
  expect(nudgeTarget({ ...base, scrollLeft: 100, direction: -1 })).toBe(0);
});
test("nudge honours a card count and a zero range", () => {
  expect(nudgeTarget({ scrollLeft: 0, step: 52, maxScroll: 1000, direction: 1, cards: 5 })).toBe(260);
  expect(nudgeTarget({ scrollLeft: 0, step: 52, maxScroll: 0, direction: 1 })).toBe(0);
});

test("wheel uses deltaX when it dominates, else deltaY", () => {
  expect(wheelDelta({ deltaX: 40, deltaY: 5, shiftKey: false })).toBe(40);
  expect(wheelDelta({ deltaX: -40, deltaY: 5, shiftKey: false })).toBe(-40);
  expect(wheelDelta({ deltaX: 3, deltaY: 90, shiftKey: false })).toBe(90);
  expect(wheelDelta({ deltaX: 0, deltaY: -60, shiftKey: true })).toBe(-60);
  expect(wheelDelta({ deltaX: 7, deltaY: 7, shiftKey: false })).toBe(7);
});
test("wheel is 0 when both deltas are 0", () => {
  expect(wheelDelta({ deltaX: 0, deltaY: 0, shiftKey: false })).toBe(0);
  expect(Object.is(wheelDelta({ deltaX: -0, deltaY: -0, shiftKey: false }), 0)).toBe(true);
});

test("Escape clears only a real selection that nothing else owns", () => {
  const free = { selectionCount: 2, sheetOpen: false, popupNeedsYou: false, inTextField: false };
  expect(shouldClearOnEscape(free)).toBe(true);
  expect(shouldClearOnEscape({ ...free, selectionCount: 0 })).toBe(false);
  expect(shouldClearOnEscape({ ...free, sheetOpen: true })).toBe(false);
  expect(shouldClearOnEscape({ ...free, popupNeedsYou: true })).toBe(false);
  expect(shouldClearOnEscape({ ...free, inTextField: true })).toBe(false);
});

test("a pop-up takes focus only when it needs you and you are not typing", () => {
  expect(shouldFocusPopup({ needsAction: true, inTextField: false })).toBe(true);
  expect(shouldFocusPopup({ needsAction: true, inTextField: true })).toBe(false);
  expect(shouldFocusPopup({ needsAction: false, inTextField: false })).toBe(false);
});

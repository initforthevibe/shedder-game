import { expect, test } from "vitest";
import type { Card } from "@/engine/types";
import { DRAG_THRESHOLD_PX, dragSelection, filterDropIds, isDrop } from "../dragPlay";

const c = (id: string, rank: Card["rank"] = "5"): Card => ({ id, rank, suit: "H" });

test("the threshold is 6px", () => {
  expect(DRAG_THRESHOLD_PX).toBe(6);
});

const rect = { left: 100, top: 100, right: 200, bottom: 200 };
test("a drop inside the pile counts", () => {
  expect(isDrop({ x: 150, y: 150, rect })).toBe(true);
});
test("a drop on the 24px margin counts, just past it does not", () => {
  expect(isDrop({ x: 76, y: 150, rect })).toBe(true);
  expect(isDrop({ x: 224, y: 224, rect })).toBe(true);
  expect(isDrop({ x: 75, y: 150, rect })).toBe(false);
  expect(isDrop({ x: 150, y: 225, rect })).toBe(false);
});
test("a custom margin is honoured", () => {
  expect(isDrop({ x: 90, y: 150, rect, margin: 0 })).toBe(false);
  expect(isDrop({ x: 90, y: 150, rect, margin: 10 })).toBe(true);
});

// dragSelection: a drag is a click that then plays; the selection changes at drag start.
const pool: Card[] = [c("a"), c("b"), c("c", "9"), c("d", "9"), c("f1"), c("f2", "9")];
const all = () => true;
const sel = (cardId: string, selection: string[], extra: Partial<Parameters<typeof dragSelection>[0]> = {}) =>
  dragSelection({ cardId, selection, pool, canSelect: all, ...extra });

test("nothing selected: the grabbed card becomes the selection", () => {
  expect(sel("a", [])).toEqual(["a"]);
});
test("the grabbed card is already selected: the selection is dragged unchanged, never deselected", () => {
  expect(sel("a", ["a"])).toEqual(["a"]);
  expect(sel("b", ["a", "b"])).toEqual(["a", "b"]);
});
test("an unselected card of the same rank joins the selection", () => {
  expect(sel("b", ["a"])).toEqual(["a", "b"]);
});
test("an unselected card of a different rank replaces the selection", () => {
  expect(sel("c", ["a", "b"])).toEqual(["c"]);
});
test("a card that cannot be selected starts no drag", () => {
  expect(sel("a", [], { canSelect: (id) => id !== "a" })).toBeNull();
  expect(sel("a", ["b"], { canSelect: (id) => id !== "a" })).toBeNull();
  expect(sel("zzz", [])).toBeNull();
});
test("a grouped stack: nothing selected selects the whole stack", () => {
  expect(sel("c", [], { stackIds: ["c", "d"] })).toEqual(["c", "d"]);
});
test("a grouped stack of another rank replaces the selection; of the same rank it joins", () => {
  expect(sel("c", ["a"], { stackIds: ["c", "d"] })).toEqual(["c", "d"]);
  expect(sel("a", ["f1"], { stackIds: ["a", "b"] })).toEqual(["f1", "a", "b"]);
});
test("a grouped stack with some cards already selected: the selection is dragged unchanged", () => {
  expect(sel("c", ["c"], { stackIds: ["c", "d"] })).toEqual(["c"]);
});
test("a grouped stack skips cards that cannot be selected", () => {
  expect(sel("c", [], { stackIds: ["c", "d"], canSelect: (id) => id !== "d" })).toEqual(["c"]);
});
test("a face-up table card joins a same-rank hand selection (combined play) and replaces a different rank", () => {
  expect(sel("f1", ["a"])).toEqual(["a", "f1"]);
  expect(sel("f2", ["a"])).toEqual(["f2"]);
});

// filterDropIds: what a drop plays is what was grabbed, if all of it is still there and selectable.
test("a drop plays the grabbed ids when all are still in hand or on the table and selectable", () => {
  expect(filterDropIds({ ids: ["a", "f1"], pool: pool, canSelect: all })).toEqual(["a", "f1"]);
});
test("a drop with one id gone or no longer selectable plays nothing, never a partial set", () => {
  expect(filterDropIds({ ids: ["a", "gone"], pool, canSelect: all })).toBeNull();
  expect(filterDropIds({ ids: ["a", "b"], pool, canSelect: (id) => id !== "b" })).toBeNull();
  expect(filterDropIds({ ids: [], pool, canSelect: all })).toBeNull();
});

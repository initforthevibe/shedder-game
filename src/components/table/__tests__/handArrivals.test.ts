import { describe, expect, test } from "vitest";
import { arrivedIds, isPickUp, pickUpBetween } from "../handArrivals";

describe("arrivedIds", () => {
  test("ids new in next, in next order", () => {
    expect(arrivedIds(["a", "b"], ["c", "a", "d", "b"])).toEqual(["c", "d"]);
    expect(arrivedIds(["a"], ["a"])).toEqual([]);
    expect(arrivedIds([], ["x", "y"])).toEqual(["x", "y"]);
    expect(arrivedIds(["a", "b"], [])).toEqual([]);
  });
});

describe("isPickUp", () => {
  const ids = (n: number, p = "n") => Array.from({ length: n }, (_, i) => `${p}${i}`);
  test("pile 8 to 0 with hand +8", () => {
    const pile = ids(8);
    expect(isPickUp({ prevPileIds: pile, nextPileIds: [], prevHand: ids(3, "o"), nextHand: [...ids(3, "o"), ...pile] })).toBe(true);
  });
  test("pile 1 to 0 with hand +1", () => {
    expect(isPickUp({ prevPileIds: ["p"], nextPileIds: [], prevHand: ["a"], nextHand: ["a", "p"] })).toBe(true);
  });
  test("failed blind flip: the hand gains the pile and the flipped card", () => {
    expect(isPickUp({ prevPileIds: ["p", "q"], nextPileIds: [], prevHand: ["a"], nextHand: ["a", "p", "q", "f"] })).toBe(true);
  });
  test("pile grows while hand gains from the deck", () => {
    expect(isPickUp({ prevPileIds: ids(5, "p"), nextPileIds: ids(6, "p"), prevHand: ["a"], nextHand: ["a", "b", "c"] })).toBe(false);
  });
  test("burned pile, hand unchanged or smaller", () => {
    expect(isPickUp({ prevPileIds: ids(4, "p"), nextPileIds: [], prevHand: ["a", "b"], nextHand: ["a", "b"] })).toBe(false);
    expect(isPickUp({ prevPileIds: ids(4, "p"), nextPileIds: [], prevHand: ["a", "b"], nextHand: ["a"] })).toBe(false);
  });
  test("small pile burned while the hand refills from the deck by the same count", () => {
    expect(isPickUp({ prevPileIds: ["p", "q"], nextPileIds: [], prevHand: ["a"], nextHand: ["a", "d1", "d2"] })).toBe(false);
  });
  test("empty pile stays empty", () => {
    expect(isPickUp({ prevPileIds: [], nextPileIds: [], prevHand: [], nextHand: ["a"] })).toBe(false);
  });
});

describe("pickUpBetween", () => {
  const base = { prevPileIds: ["p"], nextPileIds: [] as string[], prevHand: ["a"], nextHand: ["a", "p"] };
  test("turn to turn: a real pick-up", () => {
    expect(pickUpBetween({ ...base, prevPhase: "turn", nextPhase: "turn" })).toBe(true);
  });
  test("finished to swap: the pile card dealt into the new hand is not a pick-up", () => {
    expect(pickUpBetween({ ...base, prevPhase: "finished", nextPhase: "swap" })).toBe(false);
    expect(pickUpBetween({ ...base, prevPhase: "finished", nextPhase: "turn" })).toBe(false);
  });
  test("into the stupid-tax or swap phase is never a pick-up", () => {
    expect(pickUpBetween({ ...base, prevPhase: "turn", nextPhase: "stupidTax" })).toBe(false);
    expect(pickUpBetween({ ...base, prevPhase: "turn", nextPhase: "swap" })).toBe(false);
  });
});

import { describe, expect, test } from "vitest";
import { handIdAt, handIndexOf, NO_TAX_PICK, pickGive, pickTake, taxAction } from "../taxPick";

describe("pickTake", () => {
  test("picks a card", () => {
    expect(pickTake(NO_TAX_PICK, "faceUp", 1).take).toEqual({ zone: "faceUp", index: 1 });
  });
  test("another card replaces it, also in the other zone", () => {
    const a = pickTake(NO_TAX_PICK, "faceUp", 1);
    expect(pickTake(a, "faceUp", 2).take).toEqual({ zone: "faceUp", index: 2 });
    expect(pickTake(a, "hole", 1).take).toEqual({ zone: "hole", index: 1 });
  });
  test("tapping the same card again clears it", () => {
    const a = pickTake(NO_TAX_PICK, "hole", 0);
    expect(pickTake(a, "hole", 0).take).toBeNull();
  });
});

describe("pickGive", () => {
  test("picks, replaces and clears", () => {
    const a = pickGive(NO_TAX_PICK, "hand", 3);
    expect(a.give).toEqual({ zone: "hand", index: 3 });
    expect(pickGive(a, "hand", 4).give).toEqual({ zone: "hand", index: 4 });
    expect(pickGive(a, "faceUp", 3).give).toEqual({ zone: "faceUp", index: 3 });
    expect(pickGive(a, "hand", 3).give).toBeNull();
  });
});

describe("independence", () => {
  test("take and give do not affect each other", () => {
    const a = pickGive(pickTake(NO_TAX_PICK, "faceUp", 0), "hand", 0);
    expect(a).toEqual({ take: { zone: "faceUp", index: 0 }, give: { zone: "hand", index: 0 } });
    expect(pickTake(a, "faceUp", 0).give).toEqual({ zone: "hand", index: 0 });
    expect(pickGive(a, "hand", 0).take).toEqual({ zone: "faceUp", index: 0 });
  });
  test("does not mutate its input", () => {
    const a = pickTake(NO_TAX_PICK, "faceUp", 0);
    pickGive(a, "hand", 1);
    expect(a.give).toBeNull();
    expect(NO_TAX_PICK).toEqual({ take: null, give: null });
  });
});

describe("taxAction", () => {
  test("is null until both are picked", () => {
    expect(taxAction(NO_TAX_PICK, 2)).toBeNull();
    expect(taxAction(pickTake(NO_TAX_PICK, "faceUp", 0), 2)).toBeNull();
    expect(taxAction(pickGive(NO_TAX_PICK, "hand", 0), 2)).toBeNull();
  });
  test("is the exact payload with both", () => {
    const p = pickGive(pickTake(NO_TAX_PICK, "hole", 2), "faceUp", 1);
    expect(taxAction(p, 3)).toEqual({
      type: "stupidTaxSwap",
      seat: 3,
      takeZone: "hole",
      takeIndex: 2,
      giveZone: "faceUp",
      giveIndex: 1,
    });
  });
});

describe("hand index mapping", () => {
  const engineHand = [{ id: "c" }, { id: "a" }, { id: "b" }];
  // The row may show them sorted (a, b, c); the engine index stays the engine order.
  test("a card id maps to its index in the engine's order, whatever the display order", () => {
    const displayed = [...engineHand].sort((x, y) => x.id.localeCompare(y.id));
    expect(displayed.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(handIndexOf(engineHand, "a")).toBe(1);
    expect(handIndexOf(engineHand, "c")).toBe(0);
  });
  test("every id round-trips through its engine index, and the indexes are the engine order", () => {
    engineHand.forEach((c, i) => {
      expect(handIndexOf(engineHand, c.id)).toBe(i);
      expect(handIdAt(engineHand, handIndexOf(engineHand, c.id))).toBe(c.id);
    });
  });
  test("the give action carries the engine index of the card tapped in a sorted row", () => {
    const displayed = [...engineHand].sort((x, y) => x.id.localeCompare(y.id));
    const tapped = displayed[0].id; // "a", shown first, engine index 1
    const pick = pickGive(pickTake(NO_TAX_PICK, "hole", 0), "hand", handIndexOf(engineHand, tapped));
    expect(taxAction(pick, 2)).toMatchObject({ giveZone: "hand", giveIndex: 1 });
  });
  test("an unknown id is -1", () => {
    expect(handIndexOf(engineHand, "zz")).toBe(-1);
  });
  test("an index maps back to the id, null when out of range", () => {
    expect(handIdAt(engineHand, 2)).toBe("b");
    expect(handIdAt(engineHand, 3)).toBeNull();
    expect(handIdAt(engineHand, -1)).toBeNull();
  });
});

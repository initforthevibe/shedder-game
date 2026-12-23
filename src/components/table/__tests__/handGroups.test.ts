import { describe, expect, test } from "vitest";
import type { Card } from "@/engine/types";
import {
  JUMP_BAR_MIN_CARDS,
  chooserOptions,
  chooserStack,
  groupHand,
  jumpScrollLeft,
  jumpTargets,
  pickFromStack,
  stackPicked,
  toggleStack,
} from "../handGroups";

const c = (id: string, rank: Card["rank"], suit: Card["suit"] = "S"): Card => ({ id, rank, suit: rank === "JOKER" ? "X" : suit });
const deal = [c("s7", "7"), c("d7", "7", "D"), c("c9", "9", "C"), c("j1", "JOKER"), c("j2", "JOKER"), c("h7", "7", "H")];

describe("groupHand", () => {
  test("one stack per rank in order of first appearance, jokers alone", () => {
    const stacks = groupHand(deal);
    expect(stacks.map((s) => s.key)).toEqual(["7", "9", "j1", "j2"]);
    expect(stacks[0].rank).toBe("7");
    expect(stacks[0].cards.map((x) => x.id)).toEqual(["s7", "d7", "h7"]);
    expect(stacks[1].cards.map((x) => x.id)).toEqual(["c9"]);
    expect(stacks[2].cards.map((x) => x.id)).toEqual(["j1"]);
    expect(stacks[3].rank).toBe("JOKER");
  });
  test("does not mutate and handles an empty hand", () => {
    const before = deal.map((x) => x.id);
    groupHand(deal);
    expect(deal.map((x) => x.id)).toEqual(before);
    expect(groupHand([])).toEqual([]);
  });
});

describe("stackPicked", () => {
  test("selected ids of the stack, in stack order", () => {
    const [seven] = groupHand(deal);
    expect(stackPicked(seven, ["h7", "c9", "s7"])).toEqual(["s7", "h7"]);
    expect(stackPicked(seven, [])).toEqual([]);
  });
});

describe("toggleStack", () => {
  const faceUp = c("f7", "7", "H");
  const pool = [...deal, faceUp];
  const [seven] = groupHand(deal);
  const handIds = deal.map((x) => x.id);
  test("nothing selected selects the whole stack", () => {
    expect(toggleStack([], seven, pool, handIds)).toEqual(["s7", "d7", "h7"]);
  });
  test("any selected card removes all of the stack", () => {
    expect(toggleStack(["d7"], seven, pool, handIds)).toEqual([]);
    expect(toggleStack(["s7", "d7", "h7"], seven, pool, handIds)).toEqual([]);
  });
  test("keeps a selected face-up card of the same rank", () => {
    expect(toggleStack(["f7"], seven, pool, handIds)).toEqual(["f7", "s7", "d7", "h7"]);
  });
  test("keeps a face-up card when deselecting too", () => {
    expect(toggleStack(["f7", "s7"], seven, pool, handIds)).toEqual(["f7"]);
  });
  test("jokers stay single: tapping joker B with joker A selected selects only B", () => {
    const stacks = groupHand(deal);
    const jokerB = stacks.find((x) => x.key === "j2")!;
    expect(toggleStack(["j1"], jokerB, pool, handIds)).toEqual(["j2"]);
  });
  test("drops a selected card of another rank", () => {
    expect(toggleStack(["c9"], seven, pool, handIds)).toEqual(["s7", "d7", "h7"]);
  });
});

describe("pickFromStack", () => {
  const four = [c("a", "5"), c("b", "5", "H"), c("c", "5", "D"), c("d", "5", "C")];
  const [stack] = groupHand(four);
  test("first N cards plus selection outside the stack", () => {
    expect(pickFromStack(["f5", "x"], stack, 2)).toEqual(["f5", "x", "a", "b"]);
  });
  test("replaces earlier picks from the stack", () => {
    expect(pickFromStack(["d"], stack, 1)).toEqual(["a"]);
  });
  test("clamps count to 1..size", () => {
    expect(pickFromStack([], stack, 0)).toEqual(["a"]);
    expect(pickFromStack([], stack, 9)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("chooserStack", () => {
  const stacks = groupHand([c("a", "5"), c("b", "5", "H"), c("x", "9"), c("y", "9", "H"), c("z", "J")]);
  test("null with nothing selected", () => {
    expect(chooserStack(stacks, [])).toBeNull();
  });
  test("null for a single-card stack", () => {
    expect(chooserStack(stacks, ["z"])).toBeNull();
  });
  test("null when two stacks have selected cards", () => {
    expect(chooserStack(stacks, ["a", "x"])).toBeNull();
  });
  test("the stack otherwise", () => {
    expect(chooserStack(stacks, ["b"])?.key).toBe("5");
  });
});

describe("chooserOptions", () => {
  test("labels", () => {
    expect(chooserOptions(1)).toEqual([]);
    expect(chooserOptions(0)).toEqual([]);
    expect(chooserOptions(2)).toEqual([{ count: 1, label: "1" }, { count: 2, label: "all" }]);
    expect(chooserOptions(4)).toEqual([
      { count: 1, label: "1" },
      { count: 2, label: "2" },
      { count: 3, label: "3" },
      { count: 4, label: "all" },
    ]);
  });
});

describe("jump bar", () => {
  const sorted = [c("a", "3"), c("b", "3", "H"), c("c", "7"), c("d", "K"), c("e", "K", "H"), c("f", "2"), c("g", "JOKER")];
  test("jumpTargets: first index of each rank", () => {
    expect(jumpTargets(sorted)).toEqual([
      { rank: "3", index: 0 },
      { rank: "7", index: 2 },
      { rank: "K", index: 3 },
      { rank: "2", index: 5 },
      { rank: "JOKER", index: 6 },
    ]);
    expect(jumpTargets([])).toEqual([]);
  });
  test("jumpScrollLeft clamps both ends", () => {
    expect(jumpScrollLeft(3, 20, 500)).toBe(60);
    expect(jumpScrollLeft(40, 20, 500)).toBe(500);
    expect(jumpScrollLeft(-2, 20, 500)).toBe(0);
    expect(jumpScrollLeft(3, 20, -5)).toBe(0);
    expect(jumpScrollLeft(3, 20, 500, 16)).toBe(44);
    expect(jumpScrollLeft(0, 20, 500, 16)).toBe(0);
  });
  test("small hands: the jump bar only from 16 (the Hand key has no minimum: it is always there)", () => {
    expect(JUMP_BAR_MIN_CARDS).toBeGreaterThan(7);
    const three = [c("a5", "5"), c("b9", "9"), c("c5", "5", "C")];
    const stacks = groupHand(three);
    expect(stacks.map((s) => s.key)).toEqual(["5", "9"]);
    expect(stacks[0].cards.map((x) => x.id)).toEqual(["a5", "c5"]);
    // selection stays by card id, grouped or not
    expect(stackPicked(stacks[0], ["c5"])).toEqual(["c5"]);
  });
  test("thresholds", () => {
    expect(JUMP_BAR_MIN_CARDS).toBe(16);
  });
});

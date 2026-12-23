import { describe, expect, test } from "vitest";
import type { Card } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";
import { drawnSelection, isDimmed, isMarkedPlayable, isSelectable, nextSelection, pruneSelection } from "../cardRules";

const legal = (over: Partial<LegalActions>): LegalActions => ({
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false, ...over,
});
const c = (id: string, rank: Card["rank"], suit: Card["suit"] = "S"): Card => ({ id, rank, suit });

describe("isSelectable / isDimmed", () => {
  const ctx = { legal: legal({ playableCardIds: ["a"] }), handEmpty: false };
  test("playable card is selectable, others are dimmed", () => {
    expect(isSelectable("a", "hand", ctx)).toBe(true);
    expect(isSelectable("b", "hand", ctx)).toBe(false);
    expect(isDimmed("a", "hand", ctx)).toBe(false);
    expect(isDimmed("b", "hand", ctx)).toBe(true);
    expect(isDimmed("b", "faceUp", ctx)).toBe(true);
  });
  test("nothing playable: nothing is dimmed", () => {
    const none = { legal: legal({}), handEmpty: false };
    expect(isDimmed("b", "hand", none)).toBe(false);
    expect(isSelectable("b", "hand", none)).toBe(false);
  });
  test("allowAnyCard: any hand card, but face-up only once the hand is empty", () => {
    const any = { legal: legal({ allowAnyCard: true }), handEmpty: false };
    expect(isSelectable("x", "hand", any)).toBe(true);
    expect(isSelectable("x", "faceUp", any)).toBe(false);
    expect(isSelectable("x", "faceUp", { ...any, handEmpty: true })).toBe(true);
    expect(isDimmed("x", "hand", any)).toBe(false);
  });
  test("allowAnyCard hides legality even when playable ids exist", () => {
    const hidden = { legal: legal({ allowAnyCard: true, playableCardIds: ["a"] }), handEmpty: false };
    const shown = { legal: legal({ allowAnyCard: false, playableCardIds: ["a"] }), handEmpty: false };
    expect(isDimmed("b", "hand", hidden)).toBe(false);
    expect(isDimmed("b", "faceUp", hidden)).toBe(false);
    expect(isDimmed("b", "hand", shown)).toBe(true);
    expect(isDimmed("b", "faceUp", shown)).toBe(true);
  });
  test("a playable face-up card is selectable while the hand is non-empty (co-play rule)", () => {
    expect(isSelectable("a", "faceUp", ctx)).toBe(true);
  });
});

describe("nextSelection", () => {
  const pool = [c("a", "7"), c("b", "7"), c("c", "9"), c("d", "7")];
  test("toggles off a selected card", () => expect(nextSelection(["a", "b"], "a", pool)).toEqual(["b"]));
  test("adds a card of the same rank", () => expect(nextSelection(["a"], "b", pool)).toEqual(["a", "b"]));
  test("a different rank replaces the selection", () => expect(nextSelection(["a", "b"], "c", pool)).toEqual(["c"]));
  test("unknown id leaves the selection alone", () => expect(nextSelection(["a"], "zz", pool)).toEqual(["a"]));
  test("selects into an empty selection", () => expect(nextSelection([], "c", pool)).toEqual(["c"]));
});

describe("pruneSelection", () => {
  const pool = [c("a", "7"), c("b", "9")];
  test("drops ids that left the hand", () => expect(pruneSelection(["a", "gone", "b"], pool)).toEqual(["a", "b"]));
  test("keeps the same array when nothing changed", () => {
    const sel = ["a"];
    expect(pruneSelection(sel, pool)).toBe(sel);
  });
});

describe("isMarkedPlayable", () => {
  test("marks playable cards only when legality is shown", () => {
    const shown = { legal: legal({ playableCardIds: ["a"] }), handEmpty: false };
    expect(isMarkedPlayable("a", shown)).toBe(true);
    expect(isMarkedPlayable("b", shown)).toBe(false);
  });
  test("never marks anything when allowAnyCard hides legality", () => {
    const hidden = { legal: legal({ allowAnyCard: true, playableCardIds: ["a"] }), handEmpty: false };
    expect(isMarkedPlayable("a", hidden)).toBe(false);
  });
});

// What Play sends. The pile allows a 7 in every case; `playableCardIds` is built the way the
// engine would (legal.ts: playable hand cards, plus Rule A's same-rank face-up cards when the
// whole hand is one playable rank; face-up cards once the hand is empty).
describe("drawnSelection", () => {
  const s7 = c("h7s", "7", "S");
  const h7 = c("h7h", "7", "H");
  const c9 = c("h9c", "9", "C");
  const d7 = c("t7d", "7", "D");
  const kc = c("tKc", "K", "C");
  const h3 = c("t3h", "3", "H");
  const ctx = (over: Partial<LegalActions>, handEmpty: boolean) => ({ legal: legal(over), handEmpty });

  describe("(a) hand 7♠, table 7♦ K♣ 3♥, Rule A applies", () => {
    const k = ctx({ playableCardIds: ["h7s", "t7d"] }, false);
    const faceUp = [d7, kc, h3];
    test("hand card alone", () => expect(drawnSelection(["h7s"], [s7], faceUp, k)).toEqual(["h7s"]));
    test("hand and table card together", () =>
      expect(drawnSelection(["h7s", "t7d"], [s7], faceUp, k)).toEqual(["h7s", "t7d"]));
    test("table card alone", () => expect(drawnSelection(["t7d"], [s7], faceUp, k)).toEqual(["t7d"]));
  });

  test("(b) hand 7♠ 7♥, table 7♦: all three kept in selection order", () => {
    const k = ctx({ playableCardIds: ["h7s", "h7h", "t7d"] }, false);
    expect(drawnSelection(["t7d", "h7h", "h7s"], [s7, h7], [d7], k)).toEqual(["t7d", "h7h", "h7s"]);
  });

  describe("(c) hand 7♠ 9♣, table 7♦: Rule A does not apply", () => {
    const k = ctx({ playableCardIds: ["h7s"] }, false);
    test("hand 7 kept", () => expect(drawnSelection(["h7s"], [s7, c9], [d7], k)).toEqual(["h7s"]));
    test("table 7 dropped", () => expect(drawnSelection(["h7s", "t7d"], [s7, c9], [d7], k)).toEqual(["h7s"]));
  });

  describe("(d) allowAnyCard with a non-empty hand", () => {
    test("every selected hand card is kept; an unplayable table card is dropped", () => {
      const k = ctx({ allowAnyCard: true, playableCardIds: ["h7s"] }, false);
      expect(drawnSelection(["h9c", "h7s", "t7d"], [s7, c9], [d7, kc], k)).toEqual(["h9c", "h7s"]);
    });
    test("a table card in playableCardIds is kept", () => {
      const k = ctx({ allowAnyCard: true, playableCardIds: ["h7s", "t7d"] }, false);
      expect(drawnSelection(["h7s", "t7d", "tKc"], [s7], [d7, kc], k)).toEqual(["h7s", "t7d"]);
    });
  });

  describe("(e) hand empty", () => {
    const faceUp = [d7, kc, h3];
    test("a playable table card is kept", () => {
      const k = ctx({ playableCardIds: ["t7d", "t3h"] }, true);
      expect(drawnSelection(["t7d"], [], faceUp, k)).toEqual(["t7d"]);
    });
    test("with allowAnyCard any table card is kept", () => {
      const k = ctx({ allowAnyCard: true, playableCardIds: ["t7d", "t3h"] }, true);
      expect(drawnSelection(["tKc"], [], faceUp, k)).toEqual(["tKc"]);
    });
    test("an unplayable table card is dropped without allowAnyCard", () => {
      const k = ctx({ playableCardIds: ["t7d", "t3h"] }, true);
      expect(drawnSelection(["tKc", "t7d"], [], faceUp, k)).toEqual(["t7d"]);
    });
  });

  test("(f) an id in neither zone is dropped", () => {
    const k = ctx({ playableCardIds: ["h7s"] }, false);
    expect(drawnSelection(["gone", "h7s"], [s7], [d7], k)).toEqual(["h7s"]);
  });

  test("zone gates: a closed zone keeps nothing from it", () => {
    const k = ctx({ playableCardIds: ["h7s", "t7d"] }, false);
    expect(drawnSelection(["h7s", "t7d"], [s7], [d7], k, { hand: false, faceUp: true })).toEqual(["t7d"]);
    expect(drawnSelection(["h7s", "t7d"], [s7], [d7], k, { hand: true, faceUp: false })).toEqual(["h7s"]);
  });
});

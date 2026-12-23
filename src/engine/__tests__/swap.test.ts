import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { basicConfig, isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function freshGame(seed = "swap-test"): GameState {
  return createGame({ seed, playerIds: ["a", "b", "c"], config: basicConfig(1) });
}

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("swap phase", () => {
  test("swapCards exchanges a hand card with an own face-up card", () => {
    const g = freshGame();
    const handCard = g.seats[0].hand[0];
    const upCard = g.seats[0].faceUp[0];
    const next = unwrap(applyAction(g, {
      type: "swapCards", seat: 0, handCardId: handCard.id, faceUpCardId: upCard.id,
    }));
    expect(next.seats[0].hand.map((c) => c.id)).toContain(upCard.id);
    expect(next.seats[0].faceUp.map((c) => c.id)).toContain(handCard.id);
    expect(next.version).toBe(g.version + 1);
    expect(g.seats[0].hand.map((c) => c.id)).toContain(handCard.id); // input not mutated
  });

  test("cannot swap after locking, cannot act outside swap phase", () => {
    let g = freshGame();
    g = unwrap(applyAction(g, { type: "lockSwap", seat: 0 }));
    const r = applyAction(g, {
      type: "swapCards", seat: 0,
      handCardId: g.seats[0].hand[0].id, faceUpCardId: g.seats[0].faceUp[0].id,
    });
    expect(isViolation(r)).toBe(true);
  });

  test("locking all seats starts the turn phase with a valid starting seat", () => {
    let g = freshGame();
    g = unwrap(applyAction(g, { type: "lockSwap", seat: 0 }));
    expect(g.phase).toBe("swap");
    g = unwrap(applyAction(g, { type: "lockSwap", seat: 1 }));
    const r = applyAction(g, { type: "lockSwap", seat: 2 });
    const started = unwrap(r);
    expect(started.phase).toBe("turn");
    expect(started.activeSeat).toBeGreaterThanOrEqual(0);
    expect(started.activeSeat).toBeLessThan(3);
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "GAME_STARTED")).toBe(true);
    }
  });

  test("starting seat is deterministic for a given seed", () => {
    const start = (seed: string) => {
      let g = createGame({ seed, playerIds: ["a", "b", "c"], config: basicConfig(1) });
      for (const s of [0, 1, 2]) g = unwrap(applyAction(g, { type: "lockSwap", seat: s }));
      return g.activeSeat;
    };
    expect(start("det")).toBe(start("det"));
  });

  test("a player holding a 3 in hand starts", () => {
    // Find a seed where exactly one player holds a 3 after dealing.
    for (let i = 0; i < 200; i++) {
      let g = createGame({ seed: `find3-${i}`, playerIds: ["a", "b", "c"], config: basicConfig(1) });
      const holders = g.seats
        .map((s, idx) => ({ idx, has3: s.hand.some((c) => c.rank === "3") }))
        .filter((x) => x.has3);
      if (holders.length !== 1) continue;
      for (const s of [0, 1, 2]) g = unwrap(applyAction(g, { type: "lockSwap", seat: s }));
      expect(g.activeSeat).toBe(holders[0].idx);
      return;
    }
    throw new Error("no seed with exactly one 3-holder found in 200 tries");
  });
});

describe("forceStartSwap", () => {
  test("locks all seats and begins play", () => {
    const g = freshGame();
    const next = unwrap(applyAction(g, { type: "forceStartSwap" }));
    expect(next.phase).toBe("turn");
    expect(next.seats.every((s) => s.lockedSwap)).toBe(true);
    expect(next.activeSeat).toBeGreaterThanOrEqual(0);
  });

  test("rejected outside swap phase", () => {
    const g = freshGame();
    const started = unwrap(applyAction(g, { type: "forceStartSwap" }));
    const r = applyAction(started, { type: "forceStartSwap" });
    expect(isViolation(r)).toBe(true);
  });
});

// Owner rule 2026-11-15: the lowest card in hand starts, by rank and then by suit, Clubs lowest
// (Clubs < Diamonds < Hearts < Spades): the 3 of clubs always starts when someone holds it.
describe("starting player: lowest card, then suit", () => {
  // A swap-phase table with these hands; locking every seat starts play.
  function start(hands: string[][], config = basicConfig(1)): number {
    let g = makeState({
      config,
      phase: "swap",
      activeSeat: -1,
      seats: hands.map((h, i) => ({ ...seat(["a", "b", "c", "d"][i], { hand: h.map(c) }), lockedSwap: false })),
      pile: [],
    });
    for (let i = 0; i < hands.length; i++) g = unwrap(applyAction(g, { type: "lockSwap", seat: i }));
    return g.activeSeat;
  }

  test("the 3 of clubs beats the 3 of hearts", () => {
    expect(start([["3H", "KD"], ["9S", "3C"], ["4D", "6S"]])).toBe(1);
  });
  test("clubs < diamonds < hearts < spades", () => {
    expect(start([["3S", "KD"], ["3H", "KC"], ["3D", "KH"]])).toBe(2);
    expect(start([["3S", "KD"], ["3H", "KC"]])).toBe(1);
  });
  test("no 3s: the lowest plain card, again by suit", () => {
    expect(start([["4S", "KD"], ["4D", "KC"], ["6C", "KH"]])).toBe(1);
  });
  test("a card with a power never starts (a 2 or a 10 is not low)", () => {
    expect(start([["2C", "10C"], ["4H", "KC"]])).toBe(1);
  });

  test("dealt games: the seat holding the lowest plain card by rank then suit starts (200 seeds)", () => {
    const SUIT = { C: 0, D: 1, H: 2, S: 3 } as const;
    const VALUE: Record<string, number> = { "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, J: 11, Q: 12, K: 13, A: 14 };
    const plain = new Set(["3", "4", "6", "9", "J", "K", "8", "Q", "A"]); // basic: 5 mirror and 7 under have powers
    for (let i = 0; i < 200; i++) {
      let g = createGame({ seed: `suit-start-${i}`, playerIds: ["a", "b", "c", "d"], config: basicConfig(1) });
      let best: { seat: number; key: number } | null = null;
      g.seats.forEach((s, idx) => {
        for (const card of s.hand) {
          if (!plain.has(card.rank)) continue;
          const key = VALUE[card.rank] * 10 + SUIT[card.suit as keyof typeof SUIT];
          if (!best || key < best.key) best = { seat: idx, key };
        }
      });
      for (const s of [0, 1, 2, 3]) g = unwrap(applyAction(g, { type: "lockSwap", seat: s }));
      if (best) expect(g.activeSeat).toBe((best as { seat: number }).seat);
    }
  });
});

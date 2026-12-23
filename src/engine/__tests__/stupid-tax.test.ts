// src/engine/__tests__/stupid-tax.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { legalActions } from "../legal";
import { viewFor } from "../view";
import { c, makeState, seat } from "./helpers";
import { botMove } from "@/lib/game/botMove";

function taxState(): GameState {
  return makeState({
    phase: "stupidTax",
    activeSeat: -1,
    stupidTax: { winnerSeat: 0, shitheadSeat: 1 },
    seats: [
      seat("w", { hand: [c("3S"), c("4S")], faceUp: [c("6S"), c("7S"), c("8S")], hole: [c("9S"), c("9H"), c("9D")] }),
      seat("s", { hand: [c("5S"), c("5H")], faceUp: [c("KH"), c("QH"), c("JH")], hole: [c("2S"), c("2H"), c("2D")] }),
    ],
  });
}

describe("stupidTaxSwap", () => {
  test("winner takes a shithead face-up and gives a hand card — positional swap, counts intact", () => {
    const g = taxState();
    const taken = g.seats[1].faceUp[0]; // KH
    const given = g.seats[0].hand[0];   // 3S
    const r = applyAction(g, {
      type: "stupidTaxSwap", seat: 0,
      takeZone: "faceUp", takeIndex: 0, giveZone: "hand", giveIndex: 0,
    });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.seats[0].hand[0].id).toBe(taken.id);     // winner now holds KH
    expect(r.state.seats[1].faceUp[0].id).toBe(given.id);   // shithead's slot now holds 3S
    // zone counts unchanged for both
    expect(r.state.seats[0].hand).toHaveLength(2);
    expect(r.state.seats[1].faceUp).toHaveLength(3);
    expect(r.state.phase).toBe("swap");
    expect(r.state.stupidTax).toBeNull();
    expect(r.events.some((e) => e.type === "TAX_APPLIED")).toBe(true);
  });

  test("winner can take a hole slot (blind)", () => {
    const g = taxState();
    const taken = g.seats[1].hole[2];
    const r = applyAction(g, {
      type: "stupidTaxSwap", seat: 0,
      takeZone: "hole", takeIndex: 2, giveZone: "faceUp", giveIndex: 1,
    });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.seats[0].faceUp[1].id).toBe(taken.id);
  });

  test("rejects a non-winner, wrong phase, out-of-range index, and taking from hand", () => {
    expect(isViolation(applyAction(taxState(), {
      type: "stupidTaxSwap", seat: 1, takeZone: "faceUp", takeIndex: 0, giveZone: "hand", giveIndex: 0,
    }))).toBe(true);
    expect(isViolation(applyAction(makeState({ phase: "turn" }), {
      type: "stupidTaxSwap", seat: 0, takeZone: "faceUp", takeIndex: 0, giveZone: "hand", giveIndex: 0,
    }))).toBe(true);
    expect(isViolation(applyAction(taxState(), {
      type: "stupidTaxSwap", seat: 0, takeZone: "faceUp", takeIndex: 9, giveZone: "hand", giveIndex: 0,
    }))).toBe(true);
    expect(isViolation(applyAction(taxState(), {
      type: "stupidTaxSwap", seat: 0, takeZone: "faceUp", takeIndex: 0, giveZone: "hand", giveIndex: 9,
    }))).toBe(true);
  });
});

describe("stupid tax — legal + view", () => {
  test("only the winner may swap; others cannot", () => {
    const g = taxState();
    expect(legalActions(g, "w").canStupidTax).toBe(true);
    expect(legalActions(g, "s").canStupidTax).toBe(false);
  });

  test("view exposes the tax + the shithead's face-up values but only a hole count", () => {
    const g = taxState();
    const v = viewFor(g, "w");
    expect(v.phase).toBe("stupidTax");
    expect(v.stupidTax).toEqual({ winnerSeat: 0, shitheadSeat: 1 });
    expect(v.seats[1].faceUp).toHaveLength(3);   // shithead face-up values visible
    expect(v.seats[1].holeCount).toBe(3);        // hole hidden → gamble
  });
});

describe("stupid tax — bot", () => {
  test("bot winner takes the best shithead face-up and gives its worst card", () => {
    const g = taxState(); // winner seat 0 is the bot here
    const move = botMove(g, 0);
    expect(move?.type).toBe("stupidTaxSwap");
    if (move?.type !== "stupidTaxSwap") return;
    expect(move.takeZone).toBe("faceUp");
    // shithead faceUp = K,Q,J → best (min TAX_ORDER index) is K at index 0
    expect(move.takeIndex).toBe(0);
    // winner's worst card: hand has 3S (worst rank). give from hand.
    expect(move.giveZone).toBe("hand");
  });
});

// ── 2-minute hard forfeit ───────────────────────────────────────────────────
import { createGame } from "../game";
import { basicConfig } from "../types";

const taxCfg = () => {
  const cfg = basicConfig(1);
  cfg.prison = { ...cfg.prison, losersTax: true };
  return cfg;
};

describe("stupid tax — 2-minute forfeit", () => {
  test("createGame seeds a 2-minute deadline from `now` when entering stupidTax", () => {
    const g = createGame({
      seed: "fd-1", playerIds: ["w", "x", "s"], config: taxCfg(),
      tax: { winnerId: "w", shitheadId: "s" }, now: 10_000,
    });
    expect(g.phase).toBe("stupidTax");
    expect(g.turnDeadline).toBe(10_000 + 120_000);
  });

  test("resolveDeadline at/after the deadline forfeits the tax — no swap, phase → swap", () => {
    const g = taxState();
    g.turnDeadline = 1000;
    const before = g.seats.map((s) => s.faceUp.map((card) => card.id));
    const r = applyAction(g, { type: "resolveDeadline", at: 1000 });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.phase).toBe("swap");
    expect(r.state.stupidTax).toBeNull();
    expect(r.state.turnDeadline).toBe(0);
    expect(r.events.some((e) => e.type === "TAX_FORFEITED")).toBe(true);
    expect(r.state.seats.map((s) => s.faceUp.map((card) => card.id))).toEqual(before); // nothing moved
  });

  test("resolveDeadline before the deadline is a no-op (winner still choosing)", () => {
    const g = taxState();
    g.turnDeadline = 5000;
    const r = applyAction(g, { type: "resolveDeadline", at: 1000 });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.phase).toBe("stupidTax");
    expect(r.state.stupidTax).not.toBeNull();
  });

  test("completing the swap clears the deadline", () => {
    const g = taxState();
    g.turnDeadline = 5000;
    const r = applyAction(g, {
      type: "stupidTaxSwap", seat: 0,
      takeZone: "faceUp", takeIndex: 0, giveZone: "hand", giveIndex: 0,
    });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.turnDeadline).toBe(0);
    expect(r.state.phase).toBe("swap");
  });
});

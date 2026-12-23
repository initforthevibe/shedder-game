import { describe, expect, test } from "vitest";
import { createGame } from "../game";
import { basicConfig } from "../types";

const taxConfig = () => {
  const cfg = basicConfig(1);
  cfg.prison = { ...cfg.prison, losersTax: true };
  return cfg;
};

describe("stupid tax — game creation", () => {
  test("with tax + losersTax on, the next game opens in the stupidTax phase, no cards moved", () => {
    const plain = createGame({ seed: "tax-1", playerIds: ["w", "x", "s"], config: basicConfig(1) });
    const taxed = createGame({
      seed: "tax-1", playerIds: ["w", "x", "s"], config: taxConfig(),
      tax: { winnerId: "w", shitheadId: "s" },
    });
    expect(taxed.phase).toBe("stupidTax");
    expect(taxed.stupidTax).toEqual({ winnerSeat: 0, shitheadSeat: 2 });
    // identical deal, untouched (swap happens later via the action, not at deal time)
    expect(taxed.seats.map((x) => x.hand)).toEqual(plain.seats.map((x) => x.hand));
    expect(taxed.seats.map((x) => x.faceUp)).toEqual(plain.seats.map((x) => x.faceUp));
  });

  test("toggle off → no tax phase even with the option present", () => {
    const g = createGame({
      seed: "tax-2", playerIds: ["w", "s"], config: basicConfig(1),
      tax: { winnerId: "w", shitheadId: "s" },
    });
    expect(g.phase).toBe("swap");
    expect(g.stupidTax).toBeNull();
  });

  test("unknown ids → no tax phase, does not throw", () => {
    const g = createGame({
      seed: "tax-3", playerIds: ["a", "b"], config: taxConfig(),
      tax: { winnerId: "ghost", shitheadId: "a" },
    });
    expect(g.phase).toBe("swap");
    expect(g.stupidTax).toBeNull();
  });
});

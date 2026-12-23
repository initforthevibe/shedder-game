// src/engine/__tests__/legal-sa.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { legalActions } from "../legal";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const sa = southAfricanConfig(2);

describe("legalActions in SA phases", () => {
  test("aceNomination: only the nominator may nominate; targets include self, exclude out seats", () => {
    const seats = [
      seat("a", { hand: [c("AS"), c("4S")] }),
      seat("b", { hand: [c("KD")] }),
      seat("c", {}),
      seat("d", { hand: [c("KH")] }),
    ];
    seats[2].out = true;
    const g = makeState({ config: sa, seats });
    const ace = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    const la = legalActions(s, "a");
    expect(la.nominationTargets).toEqual([0, 1, 3]); // self (0) allowed; out seat (2) excluded
    expect(legalActions(s, "b").nominationTargets).toEqual([]);
    expect(la.playableCardIds).toEqual([]);
  });

  test("mustAnswerNomination: playable ids restricted to 2/5/A/JOKER; pickup offered", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("AS"), c("4S")] }),
        seat("b", { hand: [c("2D"), c("5H"), c("KD"), c("JOKER")] }),
      ],
    });
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    const la = legalActions(s, "b");
    const ranks = s.seats[1].hand
      .filter((x) => la.playableCardIds.includes(x.id))
      .map((x) => x.rank)
      .sort();
    expect(ranks).toEqual(["2", "5", "JOKER"]);
    expect(la.canPickUp).toBe(true);
  });

  test("jokerStandoff: counter offered only to joker holders who are not chain-last", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("JOKER"), c("4S")] }),
        seat("b", { hand: [c("KD")] }),
        seat("c", { hand: [c("JOKER"), c("9H")] }),
      ],
      pile: [c("KC")],
    });
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 100 }));
    expect(legalActions(s, "c").counterJokerCardIds).toHaveLength(1);
    expect(legalActions(s, "b").counterJokerCardIds).toEqual([]);
    expect(legalActions(s, "a").counterJokerCardIds).toEqual([]); // chain-last
    expect(legalActions(s, "c").playableCardIds).toEqual([]);
  });

  test("slapWindow: everyone active may slap exactly once", () => {
    const cfg = southAfricanConfig(1);
    cfg.prison = { ...cfg.prison, slap: true };
    const g = makeState({
      config: cfg,
      seats: [seat("a", { hand: [c("10H"), c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AC")],
    });
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 100 }));
    expect(legalActions(s, "a").canSlap).toBe(true);
    expect(legalActions(s, "b").canSlap).toBe(true);
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 200 }));
    expect(legalActions(s, "b").canSlap).toBe(false);
  });
});

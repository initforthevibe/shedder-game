import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("burns", () => {
  test("a 10 burns the pile and the burner goes again", () => {
    const ten = c("10H");
    const g = makeState({
      seats: [seat("a", { hand: [ten, c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AS"), c("KC")],
    });
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id] });
    const next = unwrap(r);
    expect(next.pile).toHaveLength(0);
    expect(next.burned).toHaveLength(3); // A, K, 10
    expect(next.activeSeat).toBe(0);     // go again
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "PILE_BURNED")).toBe(true);
    }
  });

  test("four of a kind played at once burns", () => {
    const nines = [c("9S"), c("9H"), c("9D"), c("9C")];
    const g = makeState({
      seats: [seat("a", { hand: [...nines, c("4S")] }), seat("b", { hand: [c("KD")] })],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: nines.map((x) => x.id) }));
    expect(next.pile).toHaveLength(0);
    expect(next.activeSeat).toBe(0);
  });

  test("four of a kind stacked across turns burns", () => {
    const pair = [c("9D"), c("9C")];
    const g = makeState({
      seats: [seat("a", { hand: [...pair, c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("6S"), c("9S"), c("9H")], // two 9s already on top
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: pair.map((x) => x.id) }));
    expect(next.pile).toHaveLength(0);
    expect(next.burned).toHaveLength(5); // 3 pile cards + 2 played = 5 burned
    expect(next.activeSeat).toBe(0);
  });

  test("a 5-mirror between the 9s breaks the four-of-a-kind (literal top four)", () => {
    const pair = [c("9D"), c("9C")];
    const g = makeState({
      seats: [seat("a", { hand: [...pair, c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("9S"), c("9H"), c("5S")], // 9 9 5 — playing two more 9s is legal (mirror) but no burn
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: pair.map((x) => x.id) }));
    expect(next.pile).toHaveLength(5);
    expect(next.activeSeat).toBe(1);
  });

  test("finishing on a 10 is allowed: burn resolves and the player is out (spec §2.2)", () => {
    const ten = c("10H");
    const g = makeState({
      seats: [
        seat("a", { hand: [ten] }), // last card
        seat("b", { hand: [c("KD")] }),
        seat("c", { hand: [c("4D")] }),
      ],
      pile: [c("AS")],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id] }));
    expect(next.seats[0].out).toBe(true);
    expect(next.finishedOrder).toEqual(["a"]);
    expect(next.phase).toBe("turn");   // two players still in
    expect(next.activeSeat).toBe(1);   // go-again is moot once out
  });
});

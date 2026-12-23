import { describe, expect, test } from "vitest";
import { applyAction, resolveJokerStandoff } from "@/engine/apply";
import { isViolation, southAfricanConfig } from "@/engine/types";
import type { GameState } from "@/engine/types";
import { viewFor } from "@/engine/view";
import { c, makeState, seat } from "@/engine/__tests__/helpers";
import { jokerMarks } from "../jokerMarks";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const sa = southAfricanConfig(2);
const NONE = { receiver: null, aggressor: null };

/** The marks, checked to be the same from every seat (they read only the shared part of the view). */
function marks(s: GameState) {
  const all = s.seats.map((x) => jokerMarks(viewFor(s, x.playerId)));
  for (const m of all) expect(m).toEqual(all[0]);
  expect(jokerMarks(viewFor(s, null))).toEqual(all[0]); // a spectator too
  return all[0];
}

/** a throws a joker on a pile; c and d hold jokers to counter with; b holds none. */
function fourSeats(): GameState {
  return makeState({
    config: sa,
    seats: [
      seat("a", { hand: [c("JOKER"), c("4S")] }),
      seat("b", { hand: [c("KD"), c("KH")] }),
      seat("c", { hand: [c("JOKER"), c("9H")] }),
      seat("d", { hand: [c("JOKER"), c("6H")] }),
    ],
    pile: [c("KC"), c("AC")],
  });
}
const jokerOf = (s: GameState, i: number) => s.seats[i].hand.find((x) => x.rank === "JOKER")!.id;
const thrown = (g = fourSeats()) =>
  unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [jokerOf(g, 0)], at: 1000 }));
const counter = (s: GameState, i: number, at: number) =>
  unwrap(applyAction(s, { type: "counterJoker", seat: i, cardId: jokerOf(s, i), at }));

describe("jokerMarks", () => {
  test("no marks in an ordinary turn", () => {
    expect(marks(fourSeats())).toEqual(NONE);
  });

  test("a joker thrown: the next player is the receiver, the thrower the aggressor", () => {
    expect(marks(thrown())).toEqual({ receiver: 1, aggressor: 0 });
  });

  test("one counter: the thrower becomes the receiver, the counterer the aggressor", () => {
    expect(marks(counter(thrown(), 2, 2000))).toEqual({ receiver: 0, aggressor: 2 });
  });

  test("two counters: both move again", () => {
    expect(marks(counter(counter(thrown(), 2, 2000), 3, 3000))).toEqual({ receiver: 2, aggressor: 3 });
  });

  test("the window resolves (the receiver eats): both marks go", () => {
    const s = thrown();
    const r = unwrap(applyAction(s, { type: "resolveDeadline", at: 1000 + sa.timers.jokerMs + 1 }));
    expect(r.phase).toBe("turn");
    expect(marks(r)).toEqual(NONE);
    const t = structuredClone(s);
    resolveJokerStandoff(t, []);
    expect(marks(t)).toEqual(NONE);
  });

  test("a last joker on an empty table burns at once: no stand-off, no marks", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("9H")] })],
      pile: [],
    });
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    expect(s.phase).not.toBe("jokerStandoff");
    expect(marks(s)).toEqual(NONE);
  });

  test("the game ends when the window resolves: no marks", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER"), c("4S")] }), seat("b", { hand: [c("JOKER")] })],
      pile: [c("KC")],
    });
    let s = thrown(g);
    expect(marks(s)).toEqual({ receiver: 1, aggressor: 0 });
    s = counter(s, 1, 2000);
    expect(marks(s)).toEqual({ receiver: 0, aggressor: 1 });
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 2000 + sa.timers.jokerMs + 1 }));
    expect(s.phase).toBe("finished");
    expect(marks(s)).toEqual(NONE);
  });

  test("with the joker rule off there are no marks", () => {
    const off = { ...sa, jokers: 0 };
    const r = applyAction(makeState({ ...fourSeats(), config: off }), {
      type: "playCards",
      seat: 0,
      cardIds: [jokerOf(fourSeats(), 0)],
      at: 1000,
    });
    if (!isViolation(r)) {
      expect(r.state.phase).not.toBe("jokerStandoff");
      expect(marks(r.state)).toEqual(NONE);
    }
    // A stand-off view in a room without the rule (the engine never makes one) is not marked either.
    expect(jokerMarks({ ...viewFor(thrown(), "a"), config: off })).toEqual(NONE);
  });

  test("receiver and aggressor on one seat (never from the engine): only the receiver", () => {
    const v = viewFor(thrown(), "a");
    const lone = { ...v, seats: v.seats.map((x, i) => ({ ...x, out: i !== 0 })) };
    expect(jokerMarks(lone)).toEqual({ receiver: 0, aggressor: null });
  });

  test("other phases and interrupts: no marks", () => {
    const v = viewFor(thrown(), "a");
    expect(jokerMarks({ ...v, phase: "turn" })).toEqual(NONE);
    expect(jokerMarks({ ...v, interrupt: null })).toEqual(NONE);
    expect(jokerMarks({ ...v, interrupt: { kind: "joker", deadline: 1, chain: [] } })).toEqual(NONE);
    expect(jokerMarks({ ...v, interrupt: { kind: "nomination", deadline: 1, nominator: 0 } })).toEqual(NONE);
  });
});

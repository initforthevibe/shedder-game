import { describe, expect, test } from "vitest";
import { applyAction, computeResults } from "../apply";
import { pointsFor } from "../scoring";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("endgame", () => {
  test("playing your last card puts you out; play continues without you", () => {
    const last = c("9H");
    const g = makeState({
      seats: [
        seat("a", { hand: [last] }),
        seat("b", { hand: [c("KD")] }),
        seat("c", { hand: [c("4D")] }),
      ],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [last.id] }));
    expect(next.seats[0].out).toBe(true);
    expect(next.finishedOrder).toEqual(["a"]);
    expect(next.phase).toBe("turn");
    expect(next.activeSeat).toBe(1);
  });

  test("going out via a final blind flip works too", () => {
    const lastHole = c("AS");
    const g = makeState({
      seats: [
        seat("a", { hole: [lastHole] }),
        seat("b", { hand: [c("KD")] }),
        seat("c", { hand: [c("4D")] }),
      ],
    });
    const next = unwrap(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 }));
    expect(next.seats[0].out).toBe(true);
  });

  test("when one player remains, the game finishes and they are the Shithead", () => {
    const last = c("9H");
    const g = makeState({
      seats: [
        seat("a", { hand: [last] }),
        seat("b", { hand: [c("KD"), c("KH")] }),
      ],
      finishedOrder: [], // 2-player game: a goes out, b is Shithead
    });
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [last.id] });
    const next = unwrap(r);
    expect(next.phase).toBe("finished");
    expect(next.finishedOrder).toEqual(["a", "b"]);
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "GAME_FINISHED")).toBe(true);
    }
  });

  test("no actions are accepted after the game finishes", () => {
    const g = makeState({
      phase: "finished",
      seats: [seat("a", { hand: [c("9H")] }), seat("b", {})],
    });
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id] }))).toBe(true);
    expect(isViolation(applyAction(g, { type: "pickUpPile", seat: 0 }))).toBe(true);
  });

  test("points: winner 4, second 2, third 1, shithead 0", () => {
    const s = makeState({
      phase: "finished",
      seats: [],
      finishedOrder: ["w", "x", "y", "z"],
    });
    expect(computeResults(s)).toEqual([
      { playerId: "w", position: 1, points: 4, wasShithead: false },
      { playerId: "x", position: 2, points: 2, wasShithead: false },
      { playerId: "y", position: 3, points: 1, wasShithead: false },
      { playerId: "z", position: 4, points: 0, wasShithead: true },
    ]);
  });

  test("the shithead always scores 0, whatever the table size", () => {
    expect([1, 2, 3].map((pos) => pointsFor(pos, 3))).toEqual([4, 2, 0]);
    expect([1, 2].map((pos) => pointsFor(pos, 2))).toEqual([4, 0]);
    expect(pointsFor(1, 1)).toBe(0);
    // Bigger tables (the engine still accepts them): places past third score 0.
    expect([1, 2, 3, 4, 5].map((pos) => pointsFor(pos, 5))).toEqual([4, 2, 1, 0, 0]);
  });
});

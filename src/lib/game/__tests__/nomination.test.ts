import { describe, expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { isViolation, southAfricanConfig, basicConfig } from "@/engine/types";
import type { GameState } from "@/engine/types";
import { viewFor, type GameView } from "@/engine/view";
import { c, makeState, seat } from "@/engine/__tests__/helpers";
import { nominatedSeat } from "../nomination";

// ── The three-field view (as the nominate sound's cut-off passes it) ─────────────────────────

const v = (o: Partial<Parameters<typeof nominatedSeat>[0]>) => ({
  mustAnswerNomination: false,
  activeSeat: 2,
  phase: "turn" as const,
  ...o,
});

describe("nominatedSeat (fields only)", () => {
  test("nobody is nominated in an ordinary turn", () => {
    expect(nominatedSeat(v({}))).toBeNull();
  });
  test("from the NOMINATED event on, the active player is the nominated one", () => {
    expect(nominatedSeat(v({ mustAnswerNomination: true, activeSeat: 3 }))).toBe(3);
  });
  test("it ends when the answer or the pick-up clears the obligation", () => {
    expect(nominatedSeat(v({ mustAnswerNomination: false, activeSeat: 3 }))).toBeNull();
  });
  test("while the Ace player is still choosing, nobody is nominated yet", () => {
    expect(nominatedSeat(v({ phase: "aceNomination", mustAnswerNomination: false, activeSeat: 1 }))).toBeNull();
  });
  test("no nominated seat in the swap phase, after the game or without a valid seat", () => {
    expect(nominatedSeat(v({ phase: "swap", mustAnswerNomination: true }))).toBeNull();
    expect(nominatedSeat(v({ phase: "finished", mustAnswerNomination: true }))).toBeNull();
    expect(nominatedSeat(v({ mustAnswerNomination: true, activeSeat: -1 }))).toBeNull();
  });
  test("an interrupt that opens during the obligation (a steal or slap window) keeps the nominated seat", () => {
    expect(nominatedSeat(v({ phase: "slapWindow", mustAnswerNomination: true, activeSeat: 0 }))).toBe(0);
  });
});

// ── Whole views from the engine (as the table passes them) ──────────────────────────────────

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const view = (s: GameState): GameView => viewFor(s, "a");

/** a holds an Ace; b can answer with a 2; c cannot answer. */
function start(): GameState {
  return makeState({
    config: southAfricanConfig(2),
    seats: [
      seat("a", { hand: [c("AS"), c("4S"), c("6S")] }),
      seat("b", { hand: [c("2D"), c("KD")] }),
      seat("c", { hand: [c("KH"), c("9H")] }),
    ],
    pile: [c("KC")],
    drawPile: [c("3C"), c("3D"), c("3H"), c("3S")],
  });
}
function nominate(target: number): GameState {
  const g = start();
  const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id] }));
  return unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: target }));
}

describe("nominatedSeat (engine views)", () => {
  test("null before any Ace, and while the Ace player is still choosing", () => {
    const g = start();
    expect(nominatedSeat(view(g))).toBeNull();
    const choosing = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id] }));
    expect(choosing.phase).toBe("aceNomination");
    expect(nominatedSeat(view(choosing))).toBeNull();
  });

  test("the target's seat once the nomination lands (any viewer, self-nomination too)", () => {
    expect(nominatedSeat(view(nominate(2)))).toBe(2);
    expect(nominatedSeat(viewFor(nominate(2), "c"))).toBe(2);
    expect(nominatedSeat(viewFor(nominate(2), null))).toBe(2);
    expect(nominatedSeat(view(nominate(0)))).toBe(0);
  });

  test("null after a valid answer", () => {
    const s = nominate(1);
    const two = s.seats[1].hand.find((x) => x.rank === "2")!;
    const answered = unwrap(applyAction(s, { type: "playCards", seat: 1, cardIds: [two.id] }));
    expect(nominatedSeat(view(answered))).toBeNull();
  });

  test("null after eating the pile", () => {
    const s = nominate(2);
    const ate = unwrap(applyAction(s, { type: "pickUpPile", seat: 2 }));
    expect(nominatedSeat(view(ate))).toBeNull();
  });

  test("null after the turn times out", () => {
    const s = { ...nominate(2), turnDeadline: 1000 };
    const timedOut = unwrap(applyAction(s, { type: "resolveDeadline", at: 2000 }));
    expect(nominatedSeat(view(timedOut))).toBeNull();
  });

  test("null in a finished game, with the rule off, for a seat that is out or outside the table", () => {
    const vv = view(nominate(2));
    expect(nominatedSeat({ ...vv, phase: "finished" })).toBeNull();
    expect(nominatedSeat({ ...vv, config: basicConfig(1) })).toBeNull();
    expect(nominatedSeat({ ...vv, seats: vv.seats.map((x, i) => (i === 2 ? { ...x, out: true } : x)) })).toBeNull();
    expect(nominatedSeat({ ...vv, activeSeat: -1 })).toBeNull();
    expect(nominatedSeat({ ...vv, activeSeat: 7 })).toBeNull();
  });
});

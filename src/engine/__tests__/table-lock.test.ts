import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { legalActions } from "../legal";
import { tableLocked } from "../powers";
import { basicConfig, isViolation } from "../types";
import type { GameState, RuleConfig } from "../types";
import { botMove } from "@/lib/game/botMove";
import { c, makeState, seat } from "./helpers";

// Table lock (DEV-579): table-top play is LOOSE by default (any card may be played; an invalid one
// eats the pile plus that card). The Table lock house rule makes it strict.
function table(extra: Partial<RuleConfig["prison"]> = {}): RuleConfig {
  const base = basicConfig(1);
  return { ...base, prison: { ...base.prison, ...extra } };
}
/** A config stored before DEV-579: only the old looseTableau switch, no tableLock. */
function legacy(looseTableau: boolean | undefined): RuleConfig {
  const base = basicConfig(1);
  const { tableLock: _drop, ...rest } = base.prison;
  void _drop;
  return { ...base, prison: (looseTableau === undefined ? rest : { ...rest, looseTableau }) as RuleConfig["prison"] };
}
function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
/** p0 has only a 4 on the tableau; the pile's top is a 9, so the 4 cannot beat it. */
function fourOnNine(config: RuleConfig): GameState {
  return makeState({
    config, drawPile: [],
    seats: [seat("p0", { hand: [], faceUp: [c("4S"), c("KD")] }), seat("p1", { hand: [c("QD")] })],
    pile: [c("9C"), c("9H")],
  });
}
const playFirstTableCard = (g: GameState) =>
  applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].faceUp[0].id] });

describe("tableLocked: the only reader of the two keys", () => {
  test("new configs are loose by default and locked when tableLock is on", () => {
    expect(tableLocked(basicConfig(1))).toBe(false);
    expect(tableLocked(table({ tableLock: true }))).toBe(true);
  });
  test("tableLock wins over a leftover legacy key", () => {
    expect(tableLocked(table({ tableLock: true, looseTableau: true }))).toBe(true);
    expect(tableLocked(table({ tableLock: false, looseTableau: false }))).toBe(false);
  });
  test("a table stored before the change keeps its behaviour: loose stays loose, the old default stays strict", () => {
    expect(tableLocked(legacy(true))).toBe(false);
    expect(tableLocked(legacy(false))).toBe(true);
    expect(tableLocked(legacy(undefined))).toBe(true);
    expect(tableLocked({ prison: undefined })).toBe(true);
  });
});

describe("loose table-top play (the default)", () => {
  test("an invalid tableau play eats the pile + that card into the hand", () => {
    const g = fourOnNine(table());
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].faceUp[0].id] });
    const next = unwrap(r);
    expect(next.seats[0].faceUp.map((x) => x.rank)).toEqual(["K"]); // 4 left the tableau
    expect(next.seats[0].hand).toHaveLength(3);                     // 9, 9, + the 4
    expect(next.pile).toHaveLength(0);
    if (!isViolation(r)) expect(r.events.some((e) => e.type === "MISPLAY_EATEN")).toBe(true);
    expect(next.activeSeat).toBe(1); // turn passed
  });

  test("a legal tableau play is unaffected (no eat)", () => {
    const g = makeState({
      config: table(), drawPile: [],
      seats: [seat("p0", { hand: [], faceUp: [c("KS"), c("5D")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("4C")],
    });
    const r = playFirstTableCard(g);
    const next = unwrap(r);
    expect(next.pile[next.pile.length - 1].rank).toBe("K");
    if (!isViolation(r)) expect(r.events.some((e) => e.type === "MISPLAY_EATEN")).toBe(false);
  });

  test("legalActions: any tableau card may be selected, though the 4 is still not a legal play", () => {
    const g = makeState({
      config: table(), drawPile: [],
      seats: [seat("p0", { hand: [], faceUp: [c("4S")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("9C")],
    });
    const legal = legalActions(g, "p0");
    expect(legal.allowAnyCard).toBe(true);
    expect(legal.playableCardIds).toHaveLength(0);
    expect(legal.canPickUp).toBe(true);
  });

  test("hand plays are not loosened: an illegal hand play is still rejected", () => {
    const g = makeState({
      config: table(), drawPile: [],
      seats: [seat("p0", { hand: [c("4S")], faceUp: [c("KD")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("9C")],
    });
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id] }))).toBe(true);
    expect(legalActions(g, "p0").allowAnyCard).toBe(false);
  });

  test("precedence: face-up illegal -> loose (card to hand); hand illegal -> noSafetyNet (card stays)", () => {
    const cfg = table({ noSafetyNet: true });
    const gFace = fourOnNine(cfg);
    const nFace = unwrap(playFirstTableCard(gFace));
    expect(nFace.seats[0].faceUp.map((x) => x.rank)).toEqual(["K"]);
    expect(nFace.seats[0].hand.some((x) => x.rank === "4")).toBe(true);

    const gHand = makeState({
      config: cfg, drawPile: [],
      seats: [seat("p0", { hand: [c("4S")], faceUp: [c("KD")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("9C")],
    });
    const nHand = unwrap(applyAction(gHand, { type: "playCards", seat: 0, cardIds: [gHand.seats[0].hand[0].id] }));
    expect(nHand.seats[0].faceUp.map((x) => x.rank)).toEqual(["K"]);
    expect(nHand.seats[0].hand.some((x) => x.rank === "4")).toBe(true);
  });

  test("bots stay legal (they pick up rather than misplay)", () => {
    const g = makeState({
      config: table(), drawPile: [],
      seats: [seat("bot0", { hand: [], faceUp: [c("4S")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("9C")],
    });
    const action = botMove(g, 0);
    expect(action).not.toBeNull();
    expect(isViolation(applyAction(g, action!))).toBe(false);
  });
});

describe("Table lock on: strict table-top play", () => {
  test("an invalid tableau play is rejected and nothing changes", () => {
    const g = fourOnNine(table({ tableLock: true }));
    expect(isViolation(playFirstTableCard(g))).toBe(true);
    expect(g.seats[0].faceUp).toHaveLength(2);
  });

  test("a valid tableau play still works", () => {
    const g = makeState({
      config: table({ tableLock: true }), drawPile: [],
      seats: [seat("p0", { hand: [], faceUp: [c("KS"), c("5D")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("4C")],
    });
    expect(unwrap(playFirstTableCard(g)).pile.at(-1)?.rank).toBe("K");
  });

  test("legalActions: allowAnyCard is false on the tableau, so the card is not selectable", () => {
    const g = makeState({
      config: table({ tableLock: true }), drawPile: [],
      seats: [seat("p0", { hand: [], faceUp: [c("4S")] }), seat("p1", { hand: [c("QD")] })],
      pile: [c("9C")],
    });
    const legal = legalActions(g, "p0");
    expect(legal.allowAnyCard).toBe(false);
    expect(legal.playableCardIds).toHaveLength(0);
    expect(legal.canPickUp).toBe(true); // the way out is to pick up the pile
  });

  test("with Expert (noSafetyNet) any card is still allowed everywhere: the table level wins", () => {
    const g = fourOnNine(table({ tableLock: true, noSafetyNet: true }));
    expect(legalActions(g, "p0").allowAnyCard).toBe(true);
  });
});

describe("tables stored before the change play as they were created", () => {
  test("legacy looseTableau true: loose (invalid tableau play eats the pile + card)", () => {
    const next = unwrap(playFirstTableCard(fourOnNine(legacy(true))));
    expect(next.seats[0].hand).toHaveLength(3);
  });
  test("legacy looseTableau false and missing: strict (invalid tableau play rejected)", () => {
    expect(isViolation(playFirstTableCard(fourOnNine(legacy(false))))).toBe(true);
    expect(isViolation(playFirstTableCard(fourOnNine(legacy(undefined))))).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import {
  advancedConfig, applyAction, createGame, isViolation, legalActions, resolveJokerStandoff, standardConfig, viewFor,
  spectatorViewFor, type GameEvent, type GameState, type RuleConfig,
} from "@/engine";
import { eventLineFor } from "@/lib/game/eventLog";
import { c, makeState, seat } from "./helpers";

const IDS = ["you", "bot-1"];
const jokersIn = (cards: { rank: string }[]) => cards.filter((c) => c.rank === "JOKER").length;
const everyone = (s: GameState) => [
  ...s.seats.flatMap((x) => [...x.hand, ...x.faceUp, ...x.hole]), ...s.drawPile, ...s.burned, ...s.pile,
];

/** A seed where no seat holds a deck joker after the deal, so every joker starts in the draw pile. */
function seedAllJokersInDraw(config: RuleConfig): string {
  for (let n = 0; n < 500; n++) {
    const seed = `pu-${n}`;
    const g = createGame({ seed, playerIds: IDS, config });
    if (!g.seats.some((s) => jokersIn([...s.hand, ...s.faceUp, ...s.hole]) > 0)) return seed;
  }
  throw new Error("no seed");
}

const four: RuleConfig = { ...advancedConfig(1), jokers: 4 };
const none: RuleConfig = { ...standardConfig(1), jokers: 0 };
const grant = { 0: { blockers: 1, draws: 2, startJoker: true } };

describe("power-up state at the deal", () => {
  it("without powerUps the state has no powerUps key and the deal is unchanged", () => {
    const a = createGame({ seed: "x", playerIds: IDS, config: four });
    expect(a.powerUps).toBeUndefined();
    expect("powerUps" in a).toBe(false);
    const b = createGame({ seed: "x", playerIds: IDS, config: four, powerUps: {} });
    expect(b.seats).toEqual(a.seats);
    expect(b.drawPile).toEqual(a.drawPile);
    expect(b.rngState).toBe(a.rngState);
  });

  it("a Starting Joker puts one real joker in the granted hand and keeps every count", () => {
    const seed = seedAllJokersInDraw(four);
    const plain = createGame({ seed, playerIds: IDS, config: four });
    const g = createGame({ seed, playerIds: IDS, config: four, powerUps: grant });
    expect(jokersIn(g.seats[0].hand)).toBeGreaterThanOrEqual(1);
    expect(g.seats[0].hand).toHaveLength(3);
    expect(g.seats[0].faceUp).toEqual(plain.seats[0].faceUp);
    expect(g.seats[0].hole).toEqual(plain.seats[0].hole);
    expect(g.seats[1]).toEqual(plain.seats[1]);
    expect(everyone(g)).toHaveLength(everyone(plain).length);
    const ids = everyone(g).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(g.powerUps).toEqual({ 0: { blockers: 1, draws: 2, startJokerDealt: true } });
  });

  it("is not spent when the deck has no jokers", () => {
    const plain = createGame({ seed: "n", playerIds: IDS, config: none });
    const g = createGame({ seed: "n", playerIds: IDS, config: none, powerUps: grant });
    expect(g.seats).toEqual(plain.seats);
    expect(g.drawPile).toEqual(plain.drawPile);
    expect(g.rngState).toBe(plain.rngState);
    expect(g.powerUps![0]).toEqual({ blockers: 1, draws: 2, startJokerDealt: false });
  });

  it("is not spent when the seat already holds a joker after the deal", () => {
    let seed = "";
    for (let n = 0; n < 2000 && !seed; n++) {
      const g = createGame({ seed: `h-${n}`, playerIds: IDS, config: four });
      if (jokersIn(g.seats[0].hand) > 0) seed = `h-${n}`;
    }
    expect(seed).not.toBe("");
    const plain = createGame({ seed, playerIds: IDS, config: four });
    const g = createGame({ seed, playerIds: IDS, config: four, powerUps: grant });
    expect(g.seats).toEqual(plain.seats);
    expect(g.rngState).toBe(plain.rngState);
    expect(g.powerUps![0].startJokerDealt).toBe(false);
  });

  it("a grant without startJoker leaves the deal alone", () => {
    const plain = createGame({ seed: "s", playerIds: IDS, config: four });
    const g = createGame({ seed: "s", playerIds: IDS, config: four, powerUps: { 0: { blockers: 0, draws: 1, startJoker: false } } });
    expect(g.seats).toEqual(plain.seats);
    expect(g.powerUps![0]).toEqual({ blockers: 0, draws: 1, startJokerDealt: false });
  });
});

describe("power-ups in views", () => {
  it("shows a player only their own counts; spectators get none", () => {
    const g = createGame({ seed: "v", playerIds: IDS, config: four, powerUps: grant });
    expect(viewFor(g, "you").myPowerUps).toEqual({ blockers: 1, draws: 2 });
    expect(viewFor(g, "bot-1").myPowerUps).toBeNull();
    expect(viewFor(g, null).myPowerUps).toBeNull();
    expect(JSON.stringify(spectatorViewFor(g))).not.toContain("owerUps");
    const plain = createGame({ seed: "v", playerIds: IDS, config: four });
    expect(viewFor(plain, "you").myPowerUps).toBeNull();
  });
});

describe("Joker Blocker", () => {
  const sa = advancedConfig(2);
  const ok = (r: ReturnType<typeof applyAction>) => {
    if (isViolation(r)) throw new Error(r.error);
    return r;
  };
  /** Seat 2 threw a joker at seat 0 (the receiver), over a K and an A. */
  function standoff(blockers = 1, withPowerUps = true): GameState {
    const g = makeState({
      config: sa,
      activeSeat: 2,
      seats: [
        seat("a", { hand: [c("4S"), c("5S")] }),
        seat("b", { hand: [c("6S")] }),
        seat("c", { hand: [c("JOKER"), c("7S")] }),
      ],
      pile: [c("KC"), c("AC")],
      ...(withPowerUps ? { powerUps: { 0: { blockers, draws: 0, startJokerDealt: false } } } : {}),
    });
    return ok(applyAction(g, { type: "playCards", seat: 2, cardIds: [g.seats[2].hand[0].id], at: 1000 })).state;
  }

  it("is legal only for the receiver with a blocker left", () => {
    const s = standoff();
    expect(s.phase).toBe("jokerStandoff");
    expect(legalActions(s, "a").canBlockJoker).toBe(true);
    expect(legalActions(s, "b").canBlockJoker).toBe(false);
    expect(legalActions(s, "c").canBlockJoker).toBe(false); // the thrower
    expect(legalActions(standoff(0), "a").canBlockJoker).toBe(false);
    expect(legalActions(standoff(1, false), "a").canBlockJoker).toBe(false);
  });

  it("burns the stand-off jokers, keeps the pile, and hands the receiver the turn", () => {
    const s = standoff();
    const handBefore = s.seats[0].hand.length;
    const pileBefore = s.pile.filter((x) => x.rank !== "JOKER").map((x) => x.id);
    const r = ok(applyAction(s, { type: "blockJoker", seat: 0, at: 2000 }));
    const events: GameEvent[] = r.events;
    expect(events).toContainEqual({ type: "JOKER_BLOCKED", seat: 0 });
    expect(events.some((e) => e.type === "JOKER_EATEN")).toBe(false);
    expect(r.state.seats[0].hand).toHaveLength(handBefore);
    expect(r.state.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
    expect(r.state.pile.map((x) => x.id)).toEqual(pileBefore);
    expect(r.state.phase).toBe("turn");
    expect(r.state.interrupt).toBeNull();
    expect(r.state.activeSeat).toBe(0);
    expect(r.state.powerUps![0].blockers).toBe(0);
    // the stand-off is settled: a late deadline resolution must not eat anything
    const later = ok(applyAction(r.state, { type: "resolveDeadline", at: 99999 }));
    expect(later.events.some((e) => e.type === "JOKER_EATEN")).toBe(false);
    expect(later.state.seats[0].hand).toHaveLength(handBefore);
  });

  it("a second block is a violation, and so is a block without power-ups", () => {
    const r = ok(applyAction(standoff(), { type: "blockJoker", seat: 0, at: 2000 }));
    expect(isViolation(applyAction(r.state, { type: "blockJoker", seat: 0, at: 2001 }))).toBe(true);
    expect(isViolation(applyAction(standoff(1, false), { type: "blockJoker", seat: 0, at: 2000 }))).toBe(true);
    expect(isViolation(applyAction(standoff(0), { type: "blockJoker", seat: 0, at: 2000 }))).toBe(true);
    expect(isViolation(applyAction(standoff(), { type: "blockJoker", seat: 2, at: 2000 }))).toBe(true);
  });

  it("a counterer who played their last card goes out when the block lands", () => {
    // seat 0 throws, seat 1 counters with its last card: seat 0 is the receiver again.
    const g = makeState({
      config: sa,
      activeSeat: 0,
      seats: [
        seat("a", { hand: [c("JOKER"), c("4S")] }),
        seat("b", { hand: [c("JOKER")] }),
        seat("c", { hand: [c("7S")] }),
      ],
      pile: [c("KC")],
      powerUps: { 0: { blockers: 1, draws: 0, startJokerDealt: false } },
    });
    const thrown = ok(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 })).state;
    const countered = ok(applyAction(thrown, { type: "counterJoker", seat: 1, cardId: thrown.seats[1].hand[0].id, at: 1100 })).state;
    expect(legalActions(countered, "a").canBlockJoker).toBe(true);
    const r = ok(applyAction(countered, { type: "blockJoker", seat: 0, at: 1200 }));
    expect(r.events).toContainEqual({ type: "PLAYER_OUT", seat: 1, position: 1 });
    expect(r.state.seats[1].out).toBe(true);
    expect(r.state.burned.filter((x) => x.rank === "JOKER")).toHaveLength(2);
    expect(r.state.phase).toBe("turn");
    expect(r.state.activeSeat).toBe(0);
  });

  it("a receiver with no cards left goes out on the block and the turn moves on", () => {
    // 0 throws a joker, 1 counters with its last card, 0 counters back with its last: seat 1 is the receiver with an empty hand.
    const g = makeState({
      config: sa,
      activeSeat: 0,
      seats: [
        seat("a", { hand: [c("JOKER"), c("JOKER")] }),
        seat("b", { hand: [c("JOKER")] }),
        seat("c", { hand: [c("7S")] }),
        seat("d", { hand: [c("8S")] }),
      ],
      pile: [c("KC")],
      powerUps: { 1: { blockers: 1, draws: 0, startJokerDealt: false } },
    });
    const thrown = ok(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 })).state;
    const c1 = ok(applyAction(thrown, { type: "counterJoker", seat: 1, cardId: thrown.seats[1].hand[0].id, at: 1100 })).state;
    const c2 = ok(applyAction(c1, { type: "counterJoker", seat: 0, cardId: c1.seats[0].hand[0].id, at: 1200 })).state;
    expect(c2.seats[1].hand).toHaveLength(0);
    expect(legalActions(c2, "b").canBlockJoker).toBe(true);
    const r = ok(applyAction(c2, { type: "blockJoker", seat: 1, at: 1300 }));
    expect(r.state.seats[1].out).toBe(true);
    expect(r.state.seats[0].out).toBe(true);
    expect(r.state.phase).toBe("turn");
    expect(r.state.activeSeat).toBe(2);
  });

  it("the timeout path still eats when nobody blocks", () => {
    const s = standoff();
    const events: GameEvent[] = [];
    resolveJokerStandoff(s, events);
    expect(events.some((e) => e.type === "JOKER_EATEN")).toBe(true);
  });

  it("has an event log line", () => {
    expect(eventLineFor({ type: "JOKER_BLOCKED", seat: 0 }, () => "Ann")?.text).toBe("Ann blocked the joker 🛡️");
  });
});

describe("Extra Draw", () => {
  const std = standardConfig(2);
  const ok = (r: ReturnType<typeof applyAction>) => {
    if (isViolation(r)) throw new Error(r.error);
    return r;
  };
  const PU = (draws: number) => ({ 0: { blockers: 0, draws, startJokerDealt: false } });
  /** Seat 0 holds a 4 and a 3 on a K: stuck. Two cards in the draw pile, the top is the last one. */
  function stuck(over: Partial<GameState> = {}): GameState {
    return makeState({
      config: std,
      seats: [seat("a", { hand: [c("4S"), c("3S")], faceUp: [c("9H")] }), seat("b", { hand: [c("6S")] })],
      drawPile: [c("3C"), c("8D")],
      pile: [c("KC")],
      powerUps: PU(2),
      turnDeadline: 5000,
      ...over,
    });
  }

  it("is legal on your turn when stuck in the hand zone with a draw left", () => {
    expect(legalActions(stuck(), "a").canExtraDraw).toBe(true);
    expect(legalActions(stuck(), "b").canExtraDraw).toBe(false); // not their turn
  });

  it("draws the top card into the hand, spends one, keeps the turn and the clock", () => {
    const s = stuck();
    const top = s.drawPile[s.drawPile.length - 1];
    const r = ok(applyAction(s, { type: "extraDraw", seat: 0, at: 1000 }));
    expect(r.events).toEqual([{ type: "EXTRA_DRAWN", seat: 0 }]);
    expect(r.state.seats[0].hand.map((x) => x.id)).toContain(top.id);
    expect(r.state.seats[0].hand).toHaveLength(3);
    expect(r.state.drawPile).toHaveLength(1);
    expect(r.state.powerUps![0].draws).toBe(1);
    expect(r.state.activeSeat).toBe(0);
    expect(r.state.phase).toBe("turn");
  });

  it("keeps the turn clock (a real timer), where an ordinary action moves it", () => {
    const timed = { ...std, timers: { ...std.timers, turnMs: 30000 } };
    const s = stuck({ config: timed, turnDeadline: 5000 });
    const drew = ok(applyAction(s, { type: "extraDraw", seat: 0, at: 1000 }));
    expect(drew.state.turnDeadline).toBe(5000);
    // control: the same setup, a pick-up restarts the clock for the next player
    const ate = ok(applyAction(s, { type: "pickUpPile", seat: 0, at: 1000 }));
    expect(ate.state.turnDeadline).toBe(1000 + 30000);
  });

  it("is not legal when a hand card is playable, or the hand is empty, or no draws are left", () => {
    const playable = stuck({ seats: [seat("a", { hand: [c("AS"), c("5S")] }), seat("b", { hand: [c("6S")] })] });
    expect(legalActions(playable, "a").canExtraDraw).toBe(false);
    expect(isViolation(applyAction(playable, { type: "extraDraw", seat: 0, at: 1 }))).toBe(true);
    const faceUpZone = stuck({ seats: [seat("a", { faceUp: [c("4S")] }), seat("b", { hand: [c("6S")] })] });
    expect(legalActions(faceUpZone, "a").canExtraDraw).toBe(false);
    expect(isViolation(applyAction(faceUpZone, { type: "extraDraw", seat: 0, at: 1 }))).toBe(true);
    expect(legalActions(stuck({ powerUps: PU(0) }), "a").canExtraDraw).toBe(false);
    expect(legalActions(stuck({ powerUps: undefined }), "a").canExtraDraw).toBe(false);
    expect(isViolation(applyAction(stuck({ powerUps: undefined }), { type: "extraDraw", seat: 0, at: 1 }))).toBe(true);
  });

  it("ignores Expert's any-card rule: stuck is stuck by the normal rules", () => {
    const expert = stuck({ config: { ...std, prison: { ...std.prison, noSafetyNet: true } } });
    const la = legalActions(expert, "a");
    expect(la.allowAnyCard).toBe(true);
    expect(la.canExtraDraw).toBe(true);
  });

  it("counts as stuck under an Ace nomination when no hand card answers it", () => {
    const sa = advancedConfig(2);
    const under = stuck({
      config: sa,
      mustAnswerNomination: true,
      pile: [c("4C")],
      seats: [seat("a", { hand: [c("9S"), c("QS")] }), seat("b", { hand: [c("6S")] })],
    });
    // 9 and Q beat a 4 but neither answers a nomination
    expect(legalActions(under, "a").playableCardIds).toEqual([]);
    expect(legalActions(under, "a").canExtraDraw).toBe(true);
    const answering = stuck({
      config: sa,
      mustAnswerNomination: true,
      pile: [c("4C")],
      seats: [seat("a", { hand: [c("2S"), c("QS")] }), seat("b", { hand: [c("6S")] })],
    });
    expect(legalActions(answering, "a").canExtraDraw).toBe(false);
  });

  it("an emptied draw pile ends Extra Draw but not Pick up", () => {
    const s = stuck({ drawPile: [c("3C")] });
    const r = ok(applyAction(s, { type: "extraDraw", seat: 0, at: 1000 }));
    expect(r.state.drawPile).toHaveLength(0);
    const la = legalActions(r.state, "a");
    expect(la.canExtraDraw).toBe(false);
    expect(la.canPickUp).toBe(true);
    expect(isViolation(applyAction(r.state, { type: "extraDraw", seat: 0, at: 1001 }))).toBe(true);
  });

  it("has an event log line", () => {
    expect(eventLineFor({ type: "EXTRA_DRAWN", seat: 0 }, () => "Ann")?.text).toBe("Ann drew a free card 🎴");
  });
});

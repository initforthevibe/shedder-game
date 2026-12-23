import { describe, expect, test } from "vitest";
import { createGame } from "../game";
import { spectatorViewFor, viewFor } from "../view";
import { advancedConfig, standardConfig } from "../types";
import type { GameState, Phase, RuleConfig } from "../types";

/**
 * The security core of the league rail (spec 2.3): nothing hidden ever reaches a spectator. These
 * tests are the guard rails for a future `GameState` field: it stays out of the spectator view
 * until someone adds it to `spectatorViewFor` AND to the allow-lists below on purpose.
 */

const SEAT_KEYS = ["faceUp", "handCount", "holeCount", "lockedSwap", "out", "playerId"];
const TOP_KEYS = [
  "burnedCount", "config", "direction", "drawCount", "finishedOrder", "activeSeat", "interrupt",
  "mustAnswerNomination", "phase", "pile", "seats", "steal", "stupidTax", "turnDeadline", "version",
].sort();

const PHASES: Phase[] = ["swap", "turn", "slapWindow", "jokerStandoff", "aceNomination", "stupidTax", "finished"];

function timed(c: RuleConfig): RuleConfig {
  return { ...c, timers: { ...c.timers, jokerMs: 6000, nominationMs: 20000, slapMs: 3000, stealMs: 3000, taxMs: 60000 } };
}

/** A dealt game with some cards moved onto the pile and into the burned pile, so all zones are used. */
function dealt(seed: number, players: number, advanced: boolean): GameState {
  const ids = ["p1", "p2", "p3", "p4"].slice(0, players);
  const base = createGame({
    seed: `spectator-${seed}`, playerIds: ids, config: timed(advanced ? advancedConfig(1) : standardConfig(1)), now: 1000,
  });
  const drawPile = [...base.drawPile];
  const pile = drawPile.splice(0, 3);
  const burned = drawPile.splice(0, 2);
  return { ...base, drawPile, pile, burned, version: seed };
}

/** The same deal forced into each phase (the engine is not asked to reach it: only the view is under test). */
function inPhase(s: GameState, phase: Phase): GameState {
  const n = s.seats.length;
  switch (phase) {
    case "swap":
      return { ...s, phase, activeSeat: -1 };
    case "turn":
      return { ...s, phase, activeSeat: 0, turnDeadline: 5000, steal: { kind: "fourKind", deadline: 4000, rank: "9", need: 2 } };
    case "slapWindow":
      return { ...s, phase, activeSeat: 0, interrupt: { kind: "slap", deadline: 4000, taps: [{ seat: 1, at: 3500 }], resumeSeat: 0, resumeGoAgain: true } };
    case "jokerStandoff":
      return { ...s, phase, activeSeat: 1, interrupt: { kind: "joker", deadline: 4000, chain: [0, 1] } };
    case "aceNomination":
      return { ...s, phase, activeSeat: 0, mustAnswerNomination: true, interrupt: { kind: "nomination", deadline: 4000, nominator: n - 1 } };
    case "stupidTax":
      return { ...s, phase, activeSeat: -1, stupidTax: { winnerSeat: 0, shitheadSeat: 1 }, turnDeadline: 9000 };
    case "finished":
      return { ...s, phase, activeSeat: -1, finishedOrder: s.seats.map((x) => x.playerId), seats: s.seats.map((x) => ({ ...x, out: true })) };
  }
}

/** Card ids that exist only in a hidden zone: hand, hole, draw pile, burned (and not also public). */
function hiddenCardIds(s: GameState): string[] {
  const publicIds = new Set<string>([...s.pile.map((c) => c.id), ...s.seats.flatMap((x) => x.faceUp.map((c) => c.id))]);
  const hidden = [
    ...s.seats.flatMap((x) => [...x.hand, ...x.hole]),
    ...s.drawPile,
    ...s.burned,
  ].map((c) => c.id);
  return hidden.filter((id) => !publicIds.has(id));
}

describe("spectatorViewFor: no hidden card is ever in the payload", () => {
  test("seeds 1..50, 2-4 players, standard and advanced, every phase", () => {
    let checked = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const players = 2 + (seed % 3);
      const base = dealt(seed, players, seed % 2 === 0);
      for (const phase of PHASES) {
        const state = inPhase(base, phase);
        const hidden = hiddenCardIds(state);
        expect(hidden.length).toBeGreaterThan(10); // the scan is meaningful
        const json = JSON.stringify(spectatorViewFor(state));
        for (const id of hidden) {
          expect(json, `seed ${seed} ${phase}: hidden card ${id}`).not.toContain(`"${id}"`);
        }
        // the public cards ARE shown (the scan would pass trivially on an empty view)
        for (const c of state.pile) expect(json).toContain(`"${c.id}"`);
        checked++;
      }
    }
    expect(checked).toBe(50 * PHASES.length);
  });

  test("a field added to GameState later is absent until added on purpose", () => {
    const state = { ...inPhase(dealt(7, 3, true), "turn"), secretNote: "the draw order", seedHint: "abc" } as GameState;
    const json = JSON.stringify(spectatorViewFor(state));
    expect(json).not.toContain("secretNote");
    expect(json).not.toContain("the draw order");
    expect(json).not.toContain("seedHint");
    for (const key of ["rngState", "drawPile", "burned", "hole", "hand", "seed"]) {
      expect(json, key).not.toContain(`"${key}"`);
    }
  });

  test("a seat gaining a field later is also absent", () => {
    const base = inPhase(dealt(9, 2, false), "turn");
    const state = { ...base, seats: base.seats.map((x) => ({ ...x, secretSeatNote: "x" })) } as GameState;
    expect(JSON.stringify(spectatorViewFor(state))).not.toContain("secretSeatNote");
  });
});

describe("spectatorViewFor: exact key allow-lists", () => {
  test("every seat has exactly the allowed keys, and no `hand` key at all (absent, not null)", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const view = spectatorViewFor(inPhase(dealt(seed, 2 + (seed % 3), true), "turn"));
      for (const seat of view.seats) {
        expect(Object.keys(seat).sort()).toEqual(SEAT_KEYS);
        expect("hand" in seat).toBe(false);
      }
    }
  });

  test("the top level has exactly the allowed keys: no youSeat, no legal, no seed", () => {
    for (const phase of PHASES) {
      const view = spectatorViewFor(inPhase(dealt(3, 3, true), phase));
      expect(Object.keys(view).sort()).toEqual(TOP_KEYS);
      expect("youSeat" in view).toBe(false);
      expect("legal" in view).toBe(false);
    }
  });

  test("the interrupt and the windows carry only their known public keys", () => {
    const keys = (o: object | null) => (o ? Object.keys(o).sort() : null);
    expect(keys(spectatorViewFor(inPhase(dealt(4, 3, true), "slapWindow")).interrupt)).toEqual(["deadline", "kind", "resumeGoAgain", "resumeSeat", "taps"]);
    expect(keys(spectatorViewFor(inPhase(dealt(4, 3, true), "jokerStandoff")).interrupt)).toEqual(["chain", "deadline", "kind"]);
    expect(keys(spectatorViewFor(inPhase(dealt(4, 3, true), "aceNomination")).interrupt)).toEqual(["deadline", "kind", "nominator"]);
    expect(keys(spectatorViewFor(inPhase(dealt(4, 3, true), "turn")).steal)).toEqual(["deadline", "kind", "need", "rank"]);
    expect(keys(spectatorViewFor(inPhase(dealt(4, 3, true), "stupidTax")).stupidTax)).toEqual(["shitheadSeat", "winnerSeat"]);
  });
});

describe("spectatorViewFor: equivalence with the player view", () => {
  test("equals viewFor(state, null) with the hand keys and youSeat removed, for every state", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const base = dealt(seed, 2 + (seed % 3), seed % 2 === 1);
      for (const phase of PHASES) {
        const state = inPhase(base, phase);
        const player = viewFor(state, null);
        const { youSeat, seats, myPowerUps, ...rest } = player;
        expect(myPowerUps).toBeNull();
        expect(youSeat).toBeNull();
        const expected = { ...rest, seats: seats.map(({ hand, ...seat }) => { expect(hand).toBeNull(); return seat; }) };
        expect(spectatorViewFor(state)).toEqual(expected);
      }
    }
  });

  test("shows exactly what a seated player sees of the others (counts, face-up, pile)", () => {
    const state = inPhase(dealt(11, 4, true), "turn");
    const mine = viewFor(state, "p2");
    const spec = spectatorViewFor(state);
    spec.seats.forEach((seat, i) => {
      expect(seat.handCount).toBe(mine.seats[i].handCount);
      expect(seat.faceUp).toEqual(mine.seats[i].faceUp);
      expect(seat.holeCount).toBe(mine.seats[i].holeCount);
    });
    expect(spec.pile).toEqual(mine.pile);
    expect(spec.drawCount).toBe(mine.drawCount);
  });

  test("does not change the state it reads", () => {
    const state = inPhase(dealt(13, 3, true), "turn");
    const before = JSON.stringify(state);
    spectatorViewFor(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});

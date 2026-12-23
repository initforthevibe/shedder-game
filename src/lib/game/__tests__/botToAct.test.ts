import { describe, expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { createGame } from "@/engine/game";
import { isViolation, southAfricanConfig } from "@/engine";
import type { Card, GameState } from "@/engine";
import { botMove } from "../botMove";
import { botToAct } from "../botToAct";

const card = (rank: Card["rank"], suit: Card["suit"], n = 0): Card => ({ id: `t-${rank}-${suit}-${n}`, rank, suit });

/** Advanced table, everyone locked in, seat 1 (a bot) to play with one Ace left and nothing else. */
function botOnLastAce(): GameState {
  let g = createGame({ seed: "last-ace", playerIds: ["you", "bot-1", "bot-2", "bot-3"], config: southAfricanConfig(1) });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (isViolation(r)) throw new Error(r.error);
    g = r.state;
  }
  const s = structuredClone(g);
  s.drawPile = [];
  s.pile = [];
  s.activeSeat = 1;
  s.seats[1] = { ...s.seats[1], hand: [card("A", "S")], faceUp: [], hole: [] };
  return s;
}

describe("botToAct", () => {
  test("a bot that goes out on its last Ace still nominates", () => {
    const s = botOnLastAce();
    const ace = s.seats[1].hand[0];
    const r = applyAction(s, { type: "playCards", seat: 1, cardIds: [ace.id], at: 1_000 });
    if (isViolation(r)) throw new Error(r.error);
    const after = r.state;
    expect(after.seats[1].out).toBe(true);
    expect(after.phase).toBe("aceNomination");

    expect(botToAct(after)).toBe(1);
    const move = botMove(after, 1);
    expect(move).toMatchObject({ type: "nominate", seat: 1 });
    // It points at a player still in, never at itself.
    const target = (move as { targetSeat: number }).targetSeat;
    expect(target).not.toBe(1);
    expect(after.seats[target].out).toBe(false);

    const done = applyAction(after, move!);
    expect(isViolation(done)).toBe(false);
    if (!isViolation(done)) {
      expect(done.state.phase).toBe("turn");
      expect(done.state.activeSeat).toBe(target);
    }
  });

  test("an out bot never takes a normal turn", () => {
    const s = botOnLastAce();
    s.seats[2] = { ...s.seats[2], out: true };
    s.activeSeat = 2;
    expect(botToAct(s)).toBeNull();
  });

  test("the human is never driven by the scheduler, also when nominating", () => {
    const s = botOnLastAce();
    s.phase = "aceNomination";
    s.interrupt = { kind: "nomination", nominator: 0, deadline: 0 };
    expect(botToAct(s)).toBeNull();
  });
});

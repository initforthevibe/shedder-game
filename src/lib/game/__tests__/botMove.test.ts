import { expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { createGame } from "@/engine/game";
import { basicConfig, southAfricanConfig, isViolation, legalActions } from "@/engine";
import type { Action, GameState } from "@/engine";
import { botMove } from "../botMove";

function game(seed = "bot", sa = false): GameState {
  return createGame({
    seed,
    playerIds: ["you", "bot-1", "bot-2", "bot-3"],
    config: sa ? southAfricanConfig(1) : basicConfig(1),
  });
}
function apply(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

test("locks swap during swap phase", () => {
  const g = game();
  expect(botMove(g, 1)).toEqual({ type: "lockSwap", seat: 1 });
});

test("returned turn action is always legal", () => {
  // Drive to the turn phase: everyone locks in.
  let g = game();
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  expect(g.phase).toBe("turn");
  const seat = g.activeSeat;
  const action = botMove(g, seat);
  expect(action).not.toBeNull();
  // Whatever it chose, the engine accepts it.
  expect(isViolation(applyAction(g, action!))).toBe(false);
});

test("plays all duplicates of the chosen rank when present", () => {
  let g = game();
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  const seat = g.activeSeat;
  const action = botMove(g, seat);
  if (action && action.type === "playCards") {
    const hand = g.seats[seat].hand;
    const ranksPlayed = new Set(action.cardIds.map((id) => hand.find((c) => c.id === id)!.rank));
    expect(ranksPlayed.size).toBe(1); // single rank
    // and it played every legal card of that rank it holds
    const legal = legalActions(g, g.seats[seat].playerId);
    const playableOfRank = hand
      .filter((c) => legal.playableCardIds.includes(c.id) && ranksPlayed.has(c.rank))
      .map((c) => c.id);
    expect(action.cardIds.sort()).toEqual(playableOfRank.sort());
  }
});

test("never returns an illegal action across a full simulated game", () => {
  let g = game("sim");
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  // Run up to 400 ply: bots act on their turn, resolve deadlines otherwise.
  for (let i = 0; i < 400 && g.phase !== "finished"; i++) {
    let acted = false;
    for (let seat = 0; seat < 4; seat++) {
      const a = botMove(g, seat);
      if (a) {
        const r = applyAction(g, a);
        expect(isViolation(r)).toBe(false);
        if (!isViolation(r)) { g = r.state; acted = true; break; }
      }
    }
    if (!acted) {
      // settle any pending deadline so the sim progresses (slap window, etc.)
      const r = applyAction(g, { type: "resolveDeadline", at: Date.now() + 1_000_000 });
      if (!isViolation(r)) g = r.state; else break;
    }
  }
  expect(["finished", "turn", "swap", "slapWindow", "jokerStandoff", "aceNomination"]).toContain(g.phase);
});

test("a non-active bot counters an 8 it holds", () => {
  let g = createGame({ seed: "botc8", playerIds: ["you", "bot-1", "bot-2", "bot-3"], config: southAfricanConfig(1) });
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  const active = g.activeSeat;
  const bot = [1, 2, 3].find((i) => i !== active && i !== (active + 1) % 4)!;
  g.seats[active].hand = [{ id: "8a", rank: "8", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g.seats[bot].hand = [{ id: "8b", rank: "8", suit: "H" }, { id: "kx", rank: "K", suit: "C" }];
  g.pile = [];
  g = apply(g, { type: "playCards", seat: active, cardIds: ["8a"], at: 1000 });
  const action = botMove(g, bot);
  expect(action?.type).toBe("counterEight");
  expect(isViolation(applyAction(g, action!))).toBe(false);
});

test("plays only ONE joker at a time even when multiple jokers are held", () => {
  // South African config (jokers enabled), drive past swap phase.
  let g = createGame({
    seed: "joker-freeze",
    playerIds: ["you", "bot-1", "bot-2", "bot-3"],
    config: southAfricanConfig(1),
  });
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  expect(g.phase).toBe("turn");

  const seat = g.activeSeat;
  // Force bot's hand to contain ONLY two jokers; empty pile so they're playable.
  g.seats[seat].hand = [
    { id: "j1", rank: "JOKER", suit: "X" },
    { id: "j2", rank: "JOKER", suit: "X" },
  ];
  g.pile = [];

  const action = botMove(g, seat);
  expect(action).not.toBeNull();
  expect(action!.type).toBe("playCards");
  const playCards = action as { type: "playCards"; seat: number; cardIds: string[] };
  // Must be exactly ONE joker id (engine rejects multi-joker playCards).
  expect(playCards.cardIds).toHaveLength(1);
  expect(["j1", "j2"]).toContain(playCards.cardIds[0]);
  // Engine must accept it.
  expect(isViolation(applyAction(g, action!))).toBe(false);
});

test("a non-active bot steals to complete four-of-a-kind", () => {
  let g = createGame({ seed: "botsteal", playerIds: ["you", "bot-1", "bot-2", "bot-3"], config: southAfricanConfig(1) });
  for (let s = 0; s < 4; s++) g = apply(g, { type: "lockSwap", seat: s });
  const active = g.activeSeat;
  const bot = [1, 2, 3].find((i) => i !== active && i !== (active + 1) % 4)!; // a non-active bot
  g.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g.seats[bot].hand = [
    { id: "6b", rank: "6", suit: "H" }, { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
  ];
  g.pile = [];
  g = apply(g, { type: "playCards", seat: active, cardIds: ["6a"], at: 1000 });
  const action = botMove(g, bot);
  expect(action?.type).toBe("stealFourKind");
  expect(isViolation(applyAction(g, action!))).toBe(false);
});

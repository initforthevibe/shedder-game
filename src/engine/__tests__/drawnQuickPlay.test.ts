import { expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { spectatorViewFor, viewFor } from "../view";
import { advancedConfig, isViolation, standardConfig } from "../types";
import type { Action, Card, GameEvent, GameState, RuleConfig } from "../types";

// DEV-1172: you play, the refill draw hands you a card of the same rank, and a quick-play window
// (the four-of-a-kind steal mechanism) lets you add it before the next player moves.

const c = (id: string, rank: Card["rank"], suit: Card["suit"] = "S"): Card => ({ id, rank, suit });

function turnGame(config: RuleConfig = standardConfig(1)): GameState {
  let g = createGame({ seed: "drawn", playerIds: ["a", "b", "c", "d"], config });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }
  // Nobody else holds a 6: the four-of-a-kind steal must not be what opens.
  g.seats.forEach((seat, i) => (seat.hand = [c(`x${i}a`, "9"), c(`x${i}b`, "4"), c(`x${i}c`, "J")]));
  g.pile = [];
  return g;
}
function run(g: GameState, a: Action): { state: GameState; events: GameEvent[] } {
  const r = applyAction(g, a);
  if (isViolation(r)) throw new Error(r.error);
  return r;
}

/** The active seat holds a 6 and two others; the next card off the draw pile is `drawn`. */
function playSix(drawn: Card, config?: RuleConfig) {
  const g = turnGame(config);
  const me = g.activeSeat;
  g.seats[me].hand = [c("6a", "6"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "6"), drawn]; // pop() takes the last
  const r = run(g, { type: "playCards", seat: me, cardIds: ["6a"], at: 1000 });
  return { me, r, s: r.state };
}

test("drawing a card of the played rank opens a quick-play window for you only", () => {
  const { me, s } = playSix(c("6d", "6", "D"));
  expect(s.activeSeat).not.toBe(me);
  expect(s.steal).toEqual({ kind: "drawn", deadline: 1000 + s.config.timers.stealMs, rank: "6", seat: me, cardIds: ["6d"] });
  expect(legalActions(s, s.seats[me].playerId).stealCardIds).toEqual(["6d"]);
  for (let i = 0; i < 4; i++) if (i !== me) expect(legalActions(s, s.seats[i].playerId).stealCardIds).toEqual([]);
});

test("the window is hidden from everyone else, so nobody learns what you drew", () => {
  const { me, r, s } = playSix(c("6d", "6", "D"));
  expect(viewFor(s, s.seats[me].playerId).steal?.kind).toBe("drawn");
  for (let i = 0; i < 4; i++) if (i !== me) expect(viewFor(s, s.seats[i].playerId).steal).toBeNull();
  expect(viewFor(s, null).steal).toBeNull();
  expect(spectatorViewFor(s).steal).toBeNull();
  expect(r.events.some((e) => e.type === "STEAL_WINDOW_OPENED")).toBe(false);
});

test("quick-playing the drawn card puts it on the pile and the turn moves on again", () => {
  const { me, s } = playSix(c("6d", "6", "D"));
  const next = s.activeSeat;
  const r = run(s, { type: "stealFourKind", seat: me, cardIds: ["6d"], at: 1500 });
  expect(r.state.pile.map((x) => x.id)).toEqual(["6a", "6d"]);
  expect(r.events).toContainEqual({ type: "QUICK_PLAYED", seat: me, rank: "6" });
  expect(r.events.some((e) => e.type === "TURN_STOLEN")).toBe(false);
  expect(r.state.activeSeat).toBe(next);
  expect(r.state.seats[me].hand).toHaveLength(3); // refilled again
});

test("you can only add the drawn match, not another card", () => {
  const { me, s } = playSix(c("6d", "6", "D"));
  expect(isViolation(applyAction(s, { type: "stealFourKind", seat: me, cardIds: ["9m"], at: 1500 }))).toBe(true);
  const other = (me + 2) % 4;
  expect(isViolation(applyAction(s, { type: "stealFourKind", seat: other, cardIds: ["6d"], at: 1500 }))).toBe(true);
});

test("the next player's move closes the window", () => {
  const { me, s } = playSix(c("6d", "6", "D"));
  const after = run(s, { type: "pickUpPile", seat: s.activeSeat, at: 1200 }).state;
  expect(after.steal).toBeNull();
  expect(isViolation(applyAction(after, { type: "stealFourKind", seat: me, cardIds: ["6d"], at: 1300 }))).toBe(true);
});

test("the window runs out silently and cannot be used late", () => {
  const { me, s } = playSix(c("6d", "6", "D"));
  const late = 1000 + s.config.timers.stealMs;
  expect(isViolation(applyAction(s, { type: "stealFourKind", seat: me, cardIds: ["6d"], at: late }))).toBe(true);
  const r = run(s, { type: "resolveDeadline", at: late });
  expect(r.state.steal).toBeNull();
  expect(r.events).toEqual([]);
});

test("no window when the drawn card does not match", () => {
  const { s } = playSix(c("7d", "7", "D"));
  expect(s.steal).toBeNull();
});

test("no window when four-of-a-kind steal is off", () => {
  const cfg = standardConfig(1);
  cfg.cards = { ...cfg.cards, fourKindSteal: false };
  const { s } = playSix(c("6d", "6", "D"), cfg);
  expect(s.steal).toBeNull();
});

test("no window for a skip card (its skip already ended the play)", () => {
  const g = turnGame(advancedConfig(1));
  const me = g.activeSeat;
  g.seats[me].hand = [c("8a", "8"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "8"), c("8d", "8", "D")];
  const s = run(g, { type: "playCards", seat: me, cardIds: ["8a"], at: 1000 }).state;
  expect(s.steal?.kind).not.toBe("drawn");
});

test("no window for a skip card on a table without counter-eight either", () => {
  const cfg = advancedConfig(1);
  cfg.cards = { ...cfg.cards, counterEight: false };
  const g = turnGame(cfg);
  const me = g.activeSeat;
  g.seats[me].hand = [c("8a", "8"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "8"), c("8d", "8", "D")];
  const s = run(g, { type: "playCards", seat: me, cardIds: ["8a"], at: 1000 }).state;
  expect(s.steal).toBeNull();
});

test("another player's four-of-a-kind steal takes priority", () => {
  const g = turnGame();
  const me = g.activeSeat;
  const other = (me + 2) % 4;
  g.seats[me].hand = [c("6a", "6"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.seats[other].hand = [c("6b", "6", "H"), c("6c", "6", "C"), c("6x", "6", "D"), c("3o", "3")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "6"), c("6d", "6", "D")];
  // That holds five 6s in one deck on purpose: only the window choice is under test.
  const s = run(g, { type: "playCards", seat: me, cardIds: ["6a"], at: 1000 }).state;
  expect(s.steal?.kind).toBe("fourKind");
});

test("a drawn card that makes four of a kind uses the existing four-of-a-kind steal: it burns and you go again", () => {
  const g = turnGame();
  const me = g.activeSeat;
  g.pile = [c("6p", "6", "C"), c("6q", "6", "H")];
  g.seats[me].hand = [c("6a", "6"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "6"), c("6d", "6", "D")];
  const s = run(g, { type: "playCards", seat: me, cardIds: ["6a"], at: 1000 }).state;
  expect(s.steal?.kind).toBe("fourKind"); // you hold the one card needed, so the public steal opens
  expect(legalActions(s, s.seats[me].playerId).stealCardIds).toEqual(["6d"]);
  const r = run(s, { type: "stealFourKind", seat: me, cardIds: ["6d"], at: 1500 });
  expect(r.events.some((e) => e.type === "PILE_BURNED")).toBe(true);
  expect(r.state.pile).toEqual([]);
  expect(r.state.activeSeat).toBe(me);
});

import { expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { southAfricanConfig, isViolation } from "../types";
import type { Action, GameState } from "../types";

// NOTE on seat math: default direction is +1, so after the active seat plays,
// the turn advances to (active+1)%4 — which becomes the NEW active seat and is
// therefore ineligible to steal. Always place the completer holder at
// (active+2)%4 (a non-active, non-just-played seat).

// Build a turn-phase game on SA (fourKindSteal on), then hand-place cards.
function turnGame(): GameState {
  let g = createGame({ seed: "steal", playerIds: ["a", "b", "c", "d"], config: southAfricanConfig(1) });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }
  return g;
}
function apply(g: GameState, a: Action): GameState {
  const r = applyAction(g, a);
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

test("a play that leaves a holder opens a steal window", () => {
  const g = turnGame();
  const active = g.activeSeat;
  // give the active seat two 6s to play; give a non-active seat two 6s to complete
  const other = (active + 2) % 4;
  g.seats[active].hand = [
    { id: "6a", rank: "6", suit: "S" }, { id: "6b", rank: "6", suit: "H" },
    { id: "9z", rank: "9", suit: "C" },
  ];
  g.seats[other].hand = [
    { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
    { id: "4z", rank: "4", suit: "S" },
  ];
  g.pile = [];
  const next = apply(g, { type: "playCards", seat: active, cardIds: ["6a", "6b"] });
  expect(next.steal).not.toBeNull();
  expect(next.steal?.kind).toBe("fourKind");
  if (next.steal?.kind === "fourKind") {
    expect(next.steal.rank).toBe("6");
    expect(next.steal.need).toBe(2);
  }
});

test("no window when nobody holds the completer", () => {
  const g = turnGame();
  g.drawPile = g.drawPile.filter((c) => c.rank !== "6"); // no drawn match (DEV-1172 window)
  const active = g.activeSeat;
  g.seats.forEach((s) => (s.hand = [{ id: `x${s.playerId}`, rank: "9", suit: "S" }]));
  g.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g.pile = [];
  const next = apply(g, { type: "playCards", seat: active, cardIds: ["6a"] });
  expect(next.steal).toBeNull();
});

test("the active player picking up clears the window", () => {
  const g = turnGame();
  const active = g.activeSeat;
  const other = (active + 2) % 4;
  g.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g.seats[other].hand = [
    { id: "6b", rank: "6", suit: "H" }, { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
  ];
  g.pile = [];
  const opened = apply(g, { type: "playCards", seat: active, cardIds: ["6a"] });
  expect(opened.steal).not.toBeNull(); // need 3
  const newActive = opened.activeSeat;
  const afterPickup = apply(opened, { type: "pickUpPile", seat: newActive });
  expect(afterPickup.steal).toBeNull();
});

test("resolveDeadline past the window clears it with STEAL_WINDOW_CLOSED", () => {
  const g = turnGame();
  const active = g.activeSeat;
  const other = (active + 2) % 4;
  g.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g.seats[other].hand = [
    { id: "6b", rank: "6", suit: "H" }, { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
  ];
  g.pile = [];
  const opened = applyAction(g, { type: "playCards", seat: active, cardIds: ["6a"], at: 1000 });
  if (isViolation(opened)) throw new Error(opened.error);
  const deadline = opened.state.steal!.deadline;
  const closed = applyAction(opened.state, { type: "resolveDeadline", at: deadline + 1 });
  if (isViolation(closed)) throw new Error(closed.error);
  expect(closed.state.steal).toBeNull();
  expect(closed.events.some((e) => e.type === "STEAL_WINDOW_CLOSED")).toBe(true);
});

function openWindow(): { g: GameState; active: number; thief: number } {
  const g0 = turnGame();
  const active = g0.activeSeat;
  const thief = (active + 2) % 4;
  g0.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g0.seats[thief].hand = [
    { id: "6b", rank: "6", suit: "H" }, { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
  ];
  g0.pile = [];
  const g = apply(g0, { type: "playCards", seat: active, cardIds: ["6a"], at: 1000 });
  return { g, active, thief };
}

test("stealFourKind completes four-of-a-kind, burns, and the thief becomes active", () => {
  const { g, thief } = openWindow();
  const next = apply(g, { type: "stealFourKind", seat: thief, cardIds: ["6b", "6c", "6d"], at: 1100 });
  expect(next.pile).toEqual([]);                 // burned
  expect(next.activeSeat).toBe(thief);           // thief plays again
  expect(next.steal).toBeNull();
  expect(next.seats[thief].hand.some((c) => c.rank === "6")).toBe(false); // shed the 6s
});

test("stealFourKind rejected when window expired", () => {
  const { g, thief } = openWindow();
  const r = applyAction(g, { type: "stealFourKind", seat: thief, cardIds: ["6b", "6c", "6d"], at: g.steal!.deadline + 1 });
  expect(isViolation(r)).toBe(true);
});

test("stealFourKind rejected from the active seat and from an ineligible seat", () => {
  const { g, active } = openWindow();
  expect(isViolation(applyAction(g, { type: "stealFourKind", seat: active, cardIds: [], at: 1100 }))).toBe(true);
  const ineligible = (active + 3) % 4; // doesn't hold three 6s (thief is at active+2; active+3 holds none)
  expect(isViolation(applyAction(g, { type: "stealFourKind", seat: ineligible, cardIds: ["6b", "6c", "6d"], at: 1100 }))).toBe(true);
});

test("legalActions exposes stealCardIds to the eligible seat only", () => {
  const { g, thief, active } = openWindow();
  expect(legalActions(g, g.seats[thief].playerId).stealCardIds.length).toBe(3);
  expect(legalActions(g, g.seats[active].playerId).stealCardIds.length).toBe(0);
});

test("steal->slap: steal window is null after steal completes and slap window opens", () => {
  // Regression test for the bug where s.steal was not cleared inside doStealFourKind
  // before calling resolveAfterPlay, which returned early when prison.slap opened a slap
  // window — leaving stale s.steal set during slapWindow phase.
  const cfg = southAfricanConfig(1);
  const slapCfg = { ...cfg, prison: { ...cfg.prison, slap: true } };

  // Build a turn-phase game with slap config
  let g = createGame({ seed: "steal-slap", playerIds: ["a", "b", "c", "d"], config: slapCfg });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }

  const active = g.activeSeat;
  // thief must be at (active+2)%4 — non-active, non-next seat
  const thief = (active + 2) % 4;

  // Active seat plays one 6 (leaving 3 needed to complete four-of-a-kind)
  g.seats[active].hand = [{ id: "6a", rank: "6", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  // Thief holds three 6s to complete
  g.seats[thief].hand = [
    { id: "6b", rank: "6", suit: "H" }, { id: "6c", rank: "6", suit: "D" }, { id: "6d", rank: "6", suit: "C" },
  ];
  g.pile = [];

  // Active seat plays one 6 — opens steal window
  const opened = apply(g, { type: "playCards", seat: active, cardIds: ["6a"], at: 1000 });
  expect(opened.steal).not.toBeNull(); // steal window open

  // Thief completes four-of-a-kind — this triggers burn, which with slap:true opens a slapWindow
  const next = apply(opened, { type: "stealFourKind", seat: thief, cardIds: ["6b", "6c", "6d"], at: 1100 });

  expect(next.pile).toEqual([]);                // burned
  expect(next.phase).toBe("slapWindow");        // slap window opened
  expect(next.steal).toBeNull();                // THE FIX: no stale steal window survives into slap phase
});

// src/engine/__tests__/invariants-sa.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { randInt, seedToState } from "../rng";
import { isViolation, southAfricanConfig } from "../types";
import type { Action, GameState } from "../types";

function totalCards(s: GameState): number {
  return (
    s.drawPile.length + s.pile.length + s.burned.length +
    s.seats.reduce((t, x) => t + x.hand.length + x.faceUp.length + x.hole.length, 0)
  );
}

describe("SA random playout invariants", () => {
  test("full SA games with interrupts conserve cards and never reject legal actions", { timeout: 60_000 }, () => {
    let finished = 0;
    for (let seedN = 0; seedN < 15; seedN++) {
      const config = southAfricanConfig(2);
      config.prison = { ...config.prison, slap: true, reverseOnDoubles: true };
      config.timers = { ...config.timers, turnMs: 10_000 };
      const players = ["a", "b", "c", "d", "e", "f"];
      let g = createGame({ seed: `sa-inv-${seedN}`, playerIds: players, config });
      const expectedTotal = totalCards(g); // 108
      let rng = seedToState(`sa-driver-${seedN}`);
      let clock = 1000;
      for (let i = 0; i < players.length; i++) {
        g = step(g, { type: "lockSwap", seat: i, at: clock });
      }
      for (let stepN = 0; stepN < 16000 && g.phase !== "finished"; stepN++) {
        clock += 500;
        let action: Action | null = null;
        if (g.phase === "turn") {
          const seat = g.seats[g.activeSeat];
          const la = legalActions(g, seat.playerId);
          if (la.playableCardIds.length > 0) {
            const pick = randInt(rng, la.playableCardIds.length); rng = pick.state;
            const pickedId = la.playableCardIds[pick.value];
            // Rule A: if the picked card is a tableau card while the player still has
            // hand cards, we must include all hand cards in the play (combined play).
            const isTableauCard = seat.faceUp.some((c) => c.id === pickedId);
            const cardIds = isTableauCard && seat.hand.length > 0
              ? [...seat.hand.map((c) => c.id), pickedId]
              : [pickedId];
            action = { type: "playCards", seat: g.activeSeat, cardIds, at: clock };
          } else if (la.canBlindFlip) {
            const pick = randInt(rng, seat.hole.length); rng = pick.state;
            action = { type: "blindFlip", seat: g.activeSeat, holeIndex: pick.value, at: clock };
          } else if (la.canPickUp) {
            action = { type: "pickUpPile", seat: g.activeSeat, at: clock };
          } else {
            throw new Error(`no legal action (seed ${seedN}, step ${stepN})`);
          }
        } else if (g.phase === "aceNomination" && g.interrupt?.kind === "nomination") {
          const nominator = g.interrupt.nominator;
          const la = legalActions(g, g.seats[nominator].playerId);
          const pick = randInt(rng, la.nominationTargets.length); rng = pick.state;
          action = { type: "nominate", seat: nominator, targetSeat: la.nominationTargets[pick.value], at: clock };
        } else if (g.phase === "jokerStandoff" && g.interrupt?.kind === "joker") {
          // 50/50: try a counter if anyone can, else resolve by deadline
          const holders = g.seats
            .map((x, i) => ({ ids: legalActions(g, x.playerId).counterJokerCardIds, i }))
            .filter((h) => h.ids.length > 0);
          const coin = randInt(rng, 2); rng = coin.state;
          if (holders.length > 0 && coin.value === 1) {
            const pick = randInt(rng, holders.length); rng = pick.state;
            const h = holders[pick.value];
            action = { type: "counterJoker", seat: h.i, cardId: h.ids[0], at: clock };
          } else {
            action = { type: "resolveDeadline", at: g.interrupt.deadline + 1 };
            clock = g.interrupt.deadline + 1;
          }
        } else if (g.phase === "slapWindow" && g.interrupt?.kind === "slap") {
          const tappable = g.seats
            .map((x, i) => ({ can: legalActions(g, x.playerId).canSlap, i }))
            .filter((t) => t.can);
          const coin = randInt(rng, 2); rng = coin.state;
          if (tappable.length > 0 && coin.value === 1) {
            const pick = randInt(rng, tappable.length); rng = pick.state;
            action = { type: "slap", seat: tappable[pick.value].i, at: clock };
          } else {
            action = { type: "resolveDeadline", at: g.interrupt.deadline + 1 };
            clock = g.interrupt.deadline + 1;
          }
        } else {
          throw new Error(`unhandled phase ${g.phase} (seed ${seedN})`);
        }
        g = step(g, action);
        expect(totalCards(g)).toBe(expectedTotal);
      }
      if (g.phase === "finished") {
        finished++;
        expect(g.finishedOrder).toHaveLength(players.length);
        expect(new Set(g.finishedOrder).size).toBe(players.length);
      }
    }
    expect(finished).toBeGreaterThanOrEqual(11); // most of 15 finish

    function step(state: GameState, action: Action): GameState {
      const r = applyAction(state, action);
      if (isViolation(r)) throw new Error(`legal action rejected: ${r.error} [${action.type}]`);
      return r.state;
    }
  });
});

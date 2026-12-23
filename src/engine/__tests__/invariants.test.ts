// src/engine/__tests__/invariants.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { randInt, seedToState } from "../rng";
import { basicConfig, isViolation } from "../types";
import type { GameState } from "../types";

function totalCards(s: GameState): number {
  return (
    s.drawPile.length + s.pile.length + s.burned.length +
    s.seats.reduce((t, x) => t + x.hand.length + x.faceUp.length + x.hole.length, 0)
  );
}

describe("random playout invariants", () => {
  test("cards are conserved and random legal play never violates", () => {
    let finished = 0;
    for (let seedN = 0; seedN < 20; seedN++) {
      let g = createGame({
        seed: `inv-${seedN}`,
        playerIds: ["a", "b", "c", "d"],
        config: basicConfig(1),
      });
      const expectedTotal = totalCards(g);
      let rng = seedToState(`driver-${seedN}`);
      for (const s of [0, 1, 2, 3]) {
        const r = applyAction(g, { type: "lockSwap", seat: s });
        if (isViolation(r)) throw new Error(r.error);
        g = r.state;
      }
      for (let step = 0; step < 4000 && g.phase !== "finished"; step++) {
        const seat = g.seats[g.activeSeat];
        const la = legalActions(g, seat.playerId);
        let r;
        if (la.playableCardIds.length > 0) {
          const pick = randInt(rng, la.playableCardIds.length);
          rng = pick.state;
          const pickedId = la.playableCardIds[pick.value];
          // Rule A: if the picked card is a tableau card while the player still has
          // hand cards, we must include all hand cards in the play (combined play).
          const isTableauCard = seat.faceUp.some((c) => c.id === pickedId);
          const cardIds = isTableauCard && seat.hand.length > 0
            ? [...seat.hand.map((c) => c.id), pickedId]
            : [pickedId];
          r = applyAction(g, {
            type: "playCards", seat: g.activeSeat, cardIds,
          });
        } else if (la.canBlindFlip) {
          const pick = randInt(rng, seat.hole.length);
          rng = pick.state;
          r = applyAction(g, {
            type: "blindFlip", seat: g.activeSeat, holeIndex: pick.value,
          });
        } else if (la.canPickUp) {
          r = applyAction(g, { type: "pickUpPile", seat: g.activeSeat });
        } else {
          throw new Error(`no legal action for active player at step ${step} (seed ${seedN})`);
        }
        if (isViolation(r)) throw new Error(`legal action rejected: ${r.error} (seed ${seedN})`);
        g = r.state;
        expect(totalCards(g)).toBe(expectedTotal);
      }
      if (g.phase === "finished") {
        finished++;
        expect(g.finishedOrder).toHaveLength(4);
        expect(new Set(g.finishedOrder).size).toBe(4);
      }
    }
    // Random play may loop on rare seeds; most games must still finish.
    expect(finished).toBeGreaterThanOrEqual(15);
    // 20 full random games take about 3 s alone and over 5 s while the whole suite runs in parallel.
  }, 30_000);
});

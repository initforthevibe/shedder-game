import { describe, expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { createGame } from "@/engine/game";
import { basicConfig, isViolation } from "@/engine";
import type { Action, GameState } from "@/engine";
import { isNoOpRequest } from "../moveLoop";

function swapPhaseGame(): GameState {
  return createGame({ seed: "noop", playerIds: ["a", "b"], config: basicConfig(1), now: 1_000 });
}

function run(s: GameState, action: Action) {
  const r = applyAction(s, action);
  if (isViolation(r)) throw new Error(r.error);
  return r;
}

describe("isNoOpRequest", () => {
  test("a swap is never a no-op, although it emits no event and keeps the phase", () => {
    const s = swapPhaseGame();
    expect(s.phase).toBe("swap");
    const seat = s.seats[0];
    const action: Action = { type: "swapCards", seat: 0, at: 2_000, handCardId: seat.hand[0].id, faceUpCardId: seat.faceUp[0].id };
    const r = run(s, action);
    expect(r.events).toHaveLength(0);
    expect(r.state.phase).toBe("swap");
    expect(r.state.seats[0].faceUp[0].id).toBe(seat.hand[0].id); // the swap really happened
    expect(isNoOpRequest(action, 0, r.events.length, s, r.state)).toBe(false);
  });

  test("a deadline check with nothing due is a no-op", () => {
    const s = swapPhaseGame();
    const action: Action = { type: "resolveDeadline", at: 2_000 };
    const r = run(s, action);
    expect(isNoOpRequest(action, 0, r.events.length, s, r.state)).toBe(true);
  });

  test("a deadline check that settled something earlier in the request is not a no-op", () => {
    const s = swapPhaseGame();
    const action: Action = { type: "resolveDeadline", at: 2_000 };
    expect(isNoOpRequest(action, 1, 0, s, s)).toBe(false);
  });
});

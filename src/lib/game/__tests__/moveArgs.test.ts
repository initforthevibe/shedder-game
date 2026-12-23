import { describe, expect, test } from "vitest";
import { basicConfig, createGame } from "@/engine";
import type { Action, GameState } from "@/engine";
import { buildMoveArgs } from "../moveArgs";

function game(): GameState {
  return createGame({ seed: "args", playerIds: ["a", "b", "c"], config: basicConfig(1), now: 1_000 });
}
const act: Action = { type: "lockSwap", seat: 0, at: 1 };

describe("buildMoveArgs", () => {
  test("an ordinary move: expected version from the loaded row, new version from the state, no results", () => {
    const s = { ...game(), version: 8 };
    const a = buildMoveArgs("g", 7, s, [act]);
    expect(a).toMatchObject({ p_game: "g", p_expected_version: 7, p_new_version: 8, p_finished: false, p_results: [] });
    expect(a.p_actions).toEqual([act]);
    expect(a.p_state).toBe(s);
  });

  test("a finishing move carries one result row per player, shithead last with 0 points", () => {
    const s: GameState = { ...game(), version: 9, phase: "finished", finishedOrder: ["b", "a", "c"] };
    const a = buildMoveArgs("g", 8, s, [act]);
    expect(a.p_finished).toBe(true);
    expect(a.p_results).toEqual([
      { profile_id: "b", position: 1, points: 4, was_shithead: false },
      { profile_id: "a", position: 2, points: 2, was_shithead: false },
      { profile_id: "c", position: 3, points: 0, was_shithead: true },
    ]);
  });
});

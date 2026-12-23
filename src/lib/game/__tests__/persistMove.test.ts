import { describe, expect, test, vi } from "vitest";
import { basicConfig, createGame } from "@/engine";
import type { Action, GameState } from "@/engine";
import { persistMove } from "../moveLoop";

const base: GameState = createGame({ seed: "persist", playerIds: ["a", "b"], config: basicConfig(1), now: 1_000 });
const row = { id: "g1", room_id: "r1", state: base, version: 4, status: "playing" };
const next: GameState = { ...base, version: 5 };
const act: Action = { type: "lockSwap", seat: 0, at: 1 };

function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const calls: [string, unknown][] = [];
  const db = {
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      return result;
    },
  } as never;
  return { calls, db };
}

describe("persistMove (one round trip)", () => {
  test("makes exactly one rpc call, apply_game_move, keyed on the loaded version", async () => {
    const { db, calls } = fakeDb({ data: 5, error: null });
    expect(await persistMove(db, row, next, [act])).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe("apply_game_move");
    expect(calls[0][1]).toMatchObject({ p_game: "g1", p_expected_version: 4, p_new_version: 5, p_finished: false });
  });

  test("a lost CAS (null) returns false", async () => {
    const { db } = fakeDb({ data: null, error: null });
    expect(await persistMove(db, row, next, [act])).toBe(false);
  });

  test("an rpc error returns false (the loop retries) instead of throwing", async () => {
    const { db } = fakeDb({ data: null, error: { message: "boom" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await persistMove(db, row, next, [act])).toBe(false);
    spy.mockRestore();
  });
});

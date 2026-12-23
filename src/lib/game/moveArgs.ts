import { computeResults } from "@/engine";
import type { TableAction as Action } from "./privateTricks";
import type { GameState } from "@/engine";

/** The arguments of the `apply_game_move` rpc (migration 0016). Pure: no Supabase, no Next. */
export interface ApplyGameMoveArgs {
  p_game: string;
  p_expected_version: number;
  p_new_version: number;
  p_state: GameState;
  p_actions: Action[];
  p_finished: boolean;
  p_results: { profile_id: string; position: number; points: number; was_shithead: boolean }[];
}

/**
 * Builds the one rpc call of a move. `expectedVersion` is the version the move was computed from
 * (the compare-and-swap key); the new version is the state's own. Results are only computed when
 * the state finished the game (an empty array otherwise, never read by the database).
 */
export function buildMoveArgs(
  gameId: string, expectedVersion: number, state: GameState, applied: Action[],
): ApplyGameMoveArgs {
  const finished = state.phase === "finished";
  return {
    p_game: gameId,
    p_expected_version: expectedVersion,
    p_new_version: state.version,
    p_state: state,
    p_actions: applied,
    p_finished: finished,
    p_results: finished
      ? computeResults(state).map((r) => ({
          profile_id: r.playerId,
          position: r.position,
          points: r.points,
          was_shithead: r.wasShithead,
        }))
      : [],
  };
}

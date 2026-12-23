import { applyAction, createGame, isViolation, legalActions, spectatorViewFor, standardConfig } from "@/engine";
import type { GameState } from "@/engine";
import type { RailPayload, RailView } from "./railClient";

/**
 * A rail view from a real engine game, for the style guide and the tests: four players, every seat
 * locked in, then `plays` legal moves (first playable card, else pick up). The view is what a spectator
 * gets: `viewFor(state, null)` with the `hand` key removed from every seat. (Slice A's
 * `spectatorViewFor` does the same on the server; this only has to look like it.)
 */
export const RAIL_PLAYER_IDS = ["p0", "p1", "p2", "p3"];

export function railState(plays = 6, seed = "rail-fixture"): GameState {
  let s = createGame({ seed, playerIds: RAIL_PLAYER_IDS, config: standardConfig(1), now: 1_000 });
  for (let i = 0; i < RAIL_PLAYER_IDS.length; i++) {
    const r = applyAction(s, { type: "lockSwap", seat: i });
    if (!isViolation(r)) s = r.state;
  }
  for (let n = 0; n < plays && s.phase === "turn"; n++) {
    const seat = s.activeSeat;
    const legal = legalActions(s, s.seats[seat].playerId);
    const card = legal.playableCardIds[0];
    const r = applyAction(
      s,
      card ? { type: "playCards", seat, cardIds: [card] } : { type: "pickUpPile", seat },
    );
    if (!isViolation(r)) s = r.state;
  }
  return s;
}

export function railViewOf(state: GameState): RailView {
  return spectatorViewFor(state);
}

export function railPayloadOf(state: GameState, gameId = "g1", now = 5_000): RailPayload {
  return { gameId, roomId: "r1", version: state.version, view: railViewOf(state), events: [], serverNow: now, watchers: 3 };
}

/** The same game after `extra` more moves (a later version). */
export function laterPayload(gameId = "g1"): RailPayload {
  return railPayloadOf(railState(8), gameId, 6_000);
}

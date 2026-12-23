import type { GameEvent } from "@/engine/types";
import { parseRailBody, type RailPayload } from "./railClient";
import type { RailFailureKind } from "./railErrors";

/** Where the rail screen is. `failed` has a `failure`; `ended` means the server says the game is over. */
export type RailStatus = "loading" | "live" | "reconnecting" | "ended" | "failed";

export interface RailState {
  status: RailStatus;
  failure: RailFailureKind | null;
  /** The newest view of the game being watched, with its version and clock. */
  payload: RailPayload | null;
  /** The events of the latest accepted push; `seq` bumps with every batch (the table reads batches by it). */
  events: { events: GameEvent[]; seq: number };
  /** A push for another game of the same room arrived: the table dealt a new game. */
  nextGameId: string | null;
  watchers: number | null;
}

export const initialRailState: RailState = {
  status: "loading",
  failure: null,
  payload: null,
  events: { events: [], seq: 0 },
  nextGameId: null,
  watchers: null,
};

/** The answer to a rail fetch or heartbeat, already sorted into what the screen cares about. */
export type RailFetchResult =
  | { kind: "ok"; payload: RailPayload }
  | { kind: "ended" }
  | { kind: "failed"; failure: RailFailureKind }
  /** Offline, a 5xx or an unreadable body: try again later. */
  | { kind: "network" };

export type RailAction =
  | { type: "fetched"; gameId: string; result: RailFetchResult }
  | { type: "pushed"; gameId: string; raw: unknown }
  | { type: "watchers"; watchers: number };

/** A failure that ends the watch (the server will keep saying no) versus one worth retrying. */
function failureStops(failure: RailFailureKind, hasView: boolean): boolean {
  if (failure === "notAllowed" || failure === "full" || failure === "busy" || failure === "signedOut") return true;
  return !hasView; // rate limited or a server error before any view: nothing to show yet
}

export function railReduce(state: RailState, action: RailAction): RailState {
  switch (action.type) {
    case "watchers":
      return state.watchers === action.watchers ? state : { ...state, watchers: action.watchers };
    case "fetched": {
      const r = action.result;
      if (r.kind === "ok") {
        if (r.payload.gameId !== action.gameId) return state;
        // A slower, older answer that lost the race is dropped.
        if (state.payload && r.payload.view.version < state.payload.view.version) return state;
        return {
          ...state,
          status: "live",
          failure: null,
          payload: r.payload,
          watchers: r.payload.watchers ?? state.watchers,
        };
      }
      if (r.kind === "ended") return { ...state, status: "ended", failure: null };
      if (r.kind === "network") {
        return state.payload ? { ...state, status: "reconnecting" } : { ...state, status: "failed", failure: "error" };
      }
      return failureStops(r.failure, state.payload !== null)
        ? { ...state, status: "failed", failure: r.failure }
        : { ...state, status: "reconnecting" };
    }
    case "pushed": {
      const parsed = parseRailBody(action.raw);
      if (parsed.kind === "invalid") return state; // the poll is the authority
      if (parsed.kind === "ended") return { ...state, status: "ended", failure: null };
      const p = parsed.payload;
      if (p.gameId !== action.gameId) {
        return state.nextGameId === p.gameId ? state : { ...state, nextGameId: p.gameId };
      }
      if (state.payload && p.view.version <= state.payload.view.version) return state;
      return {
        ...state,
        status: "live",
        failure: null,
        // A push carries neither the room nor the seat names: keep what the last fetch told us.
        payload: { ...p, roomId: p.roomId ?? state.payload?.roomId, players: p.players ?? state.payload?.players },
        events: p.events.length > 0 ? { events: p.events, seq: state.events.seq + 1 } : state.events,
        watchers: p.watchers ?? state.watchers,
      };
    }
  }
}

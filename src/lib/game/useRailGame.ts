"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { GameEvent } from "@/engine/types";
import { subscribeRail } from "@/lib/realtime/roomChannel";
import type { GameData } from "./useGame";
import { RAIL_LEGAL, parseRailBody, railToGameView } from "./railClient";
import { railFailureKind } from "./railErrors";
import { initialRailState, railReduce, type RailFetchResult, type RailState } from "./railState";

/** The numbers of the rail clock. Slice A's `src/lib/rail/limits.ts` has the same ones server side. */
export const RAIL_POLL_MS = 15_000;
export const RAIL_HEARTBEAT_MS = 20_000;

export type FetchRail = (gameId: string, signal?: AbortSignal) => Promise<RailFetchResult>;
export type RailHeartbeat = (gameId: string) => Promise<RailFetchResult | { kind: "beat"; watchers: number }>;
export type LeaveRail = (gameId: string) => void;

/** Pushes of the rail topic: gets the raw payload and the channel status, returns the unsubscribe (or null for a bad room id). */
export type SubscribeRail = (
  roomId: string,
  onPush: (raw: unknown) => void,
  onStatus: (status: string) => void,
) => (() => void) | null;

/** Default: the shared private channel `room:<room>:rail` (slice A, `subscribeRail`). */
export const subscribeRailDefault: SubscribeRail = (roomId, onPush, onStatus) =>
  subscribeRail(roomId, { onView: onPush, onStatus });

/** The fixed `code` of a refusal body (`{ error, code }`), read only to tell a 409 "full" from "busy". */
async function codeOf(res: Response): Promise<unknown> {
  const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
  return body?.code;
}

function failureResult(status: number, code?: unknown): RailFetchResult {
  const failure = railFailureKind(status, code);
  // 5xx and anything else unexpected is a hiccup, not a verdict.
  return failure === "error" ? { kind: "network" } : { kind: "failed", failure };
}

/** Default: GET the rail view (it also registers this viewer). Never throws; never reads server text. */
export const fetchRailDefault: FetchRail = async (gameId, signal) => {
  try {
    const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/rail`, { cache: "no-store", signal });
    if (!res.ok) return failureResult(res.status, res.status === 409 ? await codeOf(res) : undefined);
    const parsed = parseRailBody(await res.json().catch(() => null));
    if (parsed.kind === "ok") return { kind: "ok", payload: parsed.payload };
    return parsed.kind === "ended" ? { kind: "ended" } : { kind: "network" };
  } catch {
    return { kind: "network" };
  }
};

/** Default: POST the heartbeat (keeps this viewer counted and re-checks the membership). */
export const railHeartbeatDefault: RailHeartbeat = async (gameId) => {
  try {
    const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/rail/heartbeat`, { method: "POST" });
    if (!res.ok) return failureResult(res.status, res.status === 409 ? await codeOf(res) : undefined);
    const body = (await res.json().catch(() => null)) as { watchers?: unknown; ended?: unknown } | null;
    // A finished game answers 200 { ended: true }: the game is over, not a 404.
    if (body?.ended === true) return { kind: "ended" };
    return typeof body?.watchers === "number" ? { kind: "beat", watchers: body.watchers } : { kind: "network" };
  } catch {
    return { kind: "network" };
  }
};

/** Default: tell the server this viewer left (best effort, survives the page closing). */
export const leaveRailDefault: LeaveRail = (gameId) => {
  try {
    void fetch(`/api/games/${encodeURIComponent(gameId)}/rail`, { method: "DELETE", keepalive: true }).catch(() => {});
  } catch {
    // ignore
  }
};

export interface UseRailGameOptions {
  fetchRail?: FetchRail;
  heartbeat?: RailHeartbeat;
  leave?: LeaveRail;
  subscribe?: SubscribeRail;
  pollMs?: number;
  heartbeatMs?: number;
}

export interface RailGame {
  game: GameData;
  state: RailState;
  /** The batch of events for the table (pushes only; a poll carries none). */
  lastEvents: { events: GameEvent[]; seq: number };
}

/**
 * The spectator driver: the same `GameData` shape the table reads, with no seat, no legal moves and a
 * `send` that does nothing. It shows what `GET /api/games/[id]/rail` returns (opened once, then polled
 * every 15 s and refetched when the tab comes back), takes pushes through `subscribe` when given, and
 * keeps the viewer counted with a heartbeat every 20 s. It never touches the player channels.
 */
export function useRailGame(gameId: string, opts: UseRailGameOptions = {}): RailGame {
  const {
    fetchRail = fetchRailDefault,
    heartbeat = railHeartbeatDefault,
    leave = leaveRailDefault,
    subscribe = subscribeRailDefault,
    pollMs = RAIL_POLL_MS,
    heartbeatMs = RAIL_HEARTBEAT_MS,
  } = opts;
  const [state, dispatch] = useReducer(railReduce, initialRailState);
  const skewRef = useRef(0);
  const stoppedRef = useRef(false);
  useEffect(() => {
    stoppedRef.current = state.status === "failed" || state.status === "ended";
  }, [state.status]);
  // Whether the table on screen is already over: an `ended` that comes while the game is still on is
  // not a normal finish (the league stopped being public, the host switched the rail off), so it is
  // checked once against the server, which then answers the uniform 404 and the screen says so.
  const finishedRef = useRef(false);
  useEffect(() => {
    finishedRef.current = state.payload?.view.phase === "finished";
  }, [state.payload]);

  const load = useCallback(async () => {
    const result = await fetchRail(gameId);
    if (result.kind === "ok") skewRef.current = result.payload.serverNow - Date.now();
    dispatch({ type: "fetched", gameId, result });
  }, [fetchRail, gameId]);

  useEffect(() => {
    void load();
    const poll = setInterval(() => {
      if (stoppedRef.current || document.visibilityState === "hidden") return;
      void load();
    }, pollMs);
    const beat = setInterval(() => {
      if (stoppedRef.current || document.visibilityState === "hidden") return;
      void heartbeat(gameId).then((r) => {
        if (r.kind === "beat") dispatch({ type: "watchers", watchers: r.watchers });
        else if (r.kind === "failed" || r.kind === "ended") {
          dispatch({ type: "fetched", gameId, result: r });
          if (r.kind === "ended" && !finishedRef.current) void load();
        }
      });
    }, heartbeatMs);
    const onVisible = () => {
      if (document.visibilityState === "visible" && !stoppedRef.current) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(poll);
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisible);
      leave(gameId);
    };
  }, [gameId, load, heartbeat, leave, pollMs, heartbeatMs]);

  // The live push (spec 2.3): once a fetch told us the room, listen on its rail topic. A push is checked
  // for this game and a newer version in the reducer; one that cannot be read, and a channel that comes
  // back after a loss, refetch (the 15 s poll above stays the fallback).
  const roomId = state.payload?.roomId ?? null;
  useEffect(() => {
    if (!roomId) return;
    let lost = false;
    const unsubscribe = subscribe(
      roomId,
      (raw) => {
        const parsed = parseRailBody(raw);
        if (parsed.kind === "invalid") {
          void load();
          return;
        }
        if (parsed.kind === "ok" && parsed.payload.gameId === gameId) skewRef.current = parsed.payload.serverNow - Date.now();
        dispatch({ type: "pushed", gameId, raw });
        if (parsed.kind === "ended" && !finishedRef.current) void load();
      },
      (status) => {
        if (status === "SUBSCRIBED") {
          if (lost) {
            lost = false;
            void load(); // pushes may have been missed meanwhile
          }
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          lost = true;
        }
      },
    );
    return () => unsubscribe?.();
  }, [roomId, gameId, subscribe, load]);

  const view = useMemo(() => (state.payload ? railToGameView(state.payload.view) : null), [state.payload]);
  const serverNow = useCallback(() => Date.now() + skewRef.current, []);
  const send = useCallback(async () => {}, []);
  const game = useMemo<GameData>(
    () => ({ view, seat: null, legal: view ? RAIL_LEGAL : null, send, resolving: false, lastError: null, serverNow }),
    [view, send, serverNow],
  );
  return { game, state, lastEvents: state.events };
}

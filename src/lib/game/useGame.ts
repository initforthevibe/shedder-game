"use client";

import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { subscribePlayerView, subscribeRoom } from "@/lib/realtime/roomChannel";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { GameEvent } from "@/engine/types";
import { HELD_EVENTS_TIMEOUT_MS, createHeldEvents, type HeldBatch } from "./heldEvents";
import { acceptView, isCurrentGame } from "./viewGuard";
import { PUSH_WAIT_MS, checkPushedView, isNewerPush, isPushFailure, ownViewFromAction, planUpdate } from "./viewPush";
import { parseServerTimingTotal, reportMoveTiming } from "@/lib/analytics/latency";
import { closeDrawnWindow, resolvableStealDeadline } from "./drawnWindow";

export interface GameData {
  view: GameView | null;
  seat: number | null;
  legal: LegalActions | null;
  send: (action: Record<string, unknown>) => Promise<void>;
  resolving: boolean;
  lastError: string | null;
  /** Returns current server time estimate (ms). Use instead of Date.now() for deadline comparisons. */
  serverNow: () => number;
  /**
   * Pause the game while the table plays a last-card showdown (`true`), resume after the reveal
   * (`false`). Practice only: its bots wait and its deadlines move back by the time held. A live
   * game has no local clock to pause (the server is the referee), so it leaves this out.
   */
  hold?: (on: boolean) => void;
}

const POLL_INTERVAL_MS = 15_000;

export function useGame(
  gameId: string,
  roomId: string,
  onEvents?: (events: GameEvent[]) => void,
  /** The signed-in player's profile id: names the private topic this player's views are pushed on. */
  profileId?: string,
): GameData {
  const onEventsRef = useRef(onEvents);
  onEventsRef.current = onEvents;
  const [view, setView] = useState<GameView | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [legal, setLegal] = useState<LegalActions | null>(null);
  const [resolving, setResolving] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  // Track server/client clock skew from the most recent view fetch
  const skewRef = useRef(0); // serverNow - Date.now() at fetch time

  // Ref to avoid stale closure in schedule callback
  const viewRef = useRef<GameView | null>(null);
  viewRef.current = view;

  // Resolve timer handle
  const resolveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Events of a broadcast (or of our own action's response) are held until the view they belong
  // to has been set, then delivered in the same tick, so React batches both into one render and
  // the table never sees a view without its events or events without their view. Never lost: a
  // failed refetch or `HELD_EVENTS_TIMEOUT_MS` delivers them anyway, in version order.
  const [held] = useState(() => createHeldEvents<GameEvent>());
  const [heldTimers] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  // The version of the view shown for the CURRENT game (null until one is shown, and reset when
  // the game id changes: a new game starts its versions over), and the current game id, so a
  // slower or older fetch cannot overwrite a newer view or a new game's view (see `acceptView`).
  const shownVersionRef = useRef<number | null>(null);
  const gameIdRef = useRef(gameId);
  const mountedRef = useRef(false);
  const deliver = useCallback((batches: HeldBatch<GameEvent>[]) => {
    if (batches.length === 0) return;
    // Several batches released at once reach the table as one batch, in order. (Consumers read a
    // batch with `.find` per event type, so a merged batch shows the first of each kind.)
    onEventsRef.current?.(batches.flatMap((b) => b.events));
  }, []);
  /** Hold (or deliver) a batch; `viewVersion` is the version of the view held right now. */
  const offerEvents = useCallback(
    (version: number | undefined, events: GameEvent[]) => {
      deliver(held.push(version, events, shownVersionRef.current));
      if (version !== undefined && held.pending() > 0) {
        const t = setTimeout(() => {
          heldTimers.delete(t);
          deliver(held.releaseUpTo(version));
        }, HELD_EVENTS_TIMEOUT_MS);
        heldTimers.add(t);
      }
    },
    [deliver, held, heldTimers],
  );

  // Pushed views (DEV-557 step 4): true only while the per-player channel is SUBSCRIBED. Until then
  // (and after any failure) every broadcast refetches /view, exactly as before the feature.
  const pushLiveRef = useRef(false);
  const pushLostRef = useRef(false);
  const pushLoggedRef = useRef(false);
  const waitTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  /** When the latest room `update` arrived (performance.now), for the remote timing of a pushed view. */
  const lastUpdateRef = useRef<{ version: number; at: number } | null>(null);

  /** Shows a view (fetched or pushed) and delivers the events it covers in the same tick. */
  const applyView = useCallback(
    (data: { view: GameView; seat: number | null; legal: LegalActions; serverNow: number }) => {
      skewRef.current = data.serverNow - Date.now();
      shownVersionRef.current = data.view.version;
      setView(data.view);
      setSeat(data.seat);
      setLegal(data.legal);
      // Same tick as the setters above, so the events land in the same render as the view.
      deliver(held.releaseThrough(data.view.version));
    },
    [deliver, held],
  );

  // ── fetch ──────────────────────────────────────────────────────────────────
  // Resolves true when this fetch's view was the one set (false: failed, or dropped as stale).
  const fetchView = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`/api/games/${gameId}/view`, { cache: "no-store" });
      if (!res.ok) {
        // A failed fetch of an old game must not release the new game's held events early.
        if (isCurrentGame(gameIdRef.current, gameId)) deliver(held.releaseAll());
        return false;
      }
      const data = await res.json() as {
        view: GameView;
        seat: number | null;
        legal: LegalActions;
        serverNow: number;
      };
      // An older fetch that lost the race, or one for a game that is no longer current, is dropped.
      if (
        !acceptView({
          currentGameId: gameIdRef.current,
          responseGameId: gameId,
          shownVersion: shownVersionRef.current,
          incomingVersion: data.view.version,
        })
      ) {
        return false;
      }
      applyView(data);
      return true;
    } catch {
      // network failure — keep last state, but never keep events back (this game's, not an old one's)
      if (isCurrentGame(gameIdRef.current, gameId)) deliver(held.releaseAll());
      return false;
    }
  }, [gameId, deliver, held, applyView]);

  // ── schedule /resolve at deadline ─────────────────────────────────────────
  const scheduleResolve = useCallback((currentView: GameView) => {
    if (resolveTimerRef.current) {
      clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }

    const deadlines: number[] = [];
    if (currentView.turnDeadline > 0) deadlines.push(currentView.turnDeadline);
    if (currentView.interrupt?.deadline) deadlines.push(currentView.interrupt.deadline);
    const stealDeadline = resolvableStealDeadline(currentView); // never a drawn window (DEV-1172)
    if (stealDeadline) deadlines.push(stealDeadline);
    if (deadlines.length === 0) return;

    const earliestServer = Math.min(...deadlines);
    const fireAt = earliestServer + 300 - skewRef.current; // adjust for clock skew
    const msFromNow = fireAt - Date.now();
    if (msFromNow < 0) {
      // already past — fire immediately
      void postResolve();
      return;
    }
    resolveTimerRef.current = setTimeout(() => void postResolve(), msFromNow);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function postResolve() {
    setResolving(true);
    try {
      await fetch(`/api/games/${gameId}/resolve`, { method: "POST" });
      await fetchView();
    } catch {
      // ignore
    } finally {
      setResolving(false);
    }
  }

  // Re-schedule whenever view changes
  useEffect(() => {
    if (view) scheduleResolve(view);
    return () => {
      if (resolveTimerRef.current) clearTimeout(resolveTimerRef.current);
    };
  }, [view, scheduleResolve]);

  // ── send action ───────────────────────────────────────────────────────────
  const send = useCallback(async (action: Record<string, unknown>) => {
    setLastError(null);
    try {
      const sentAt = performance.now();
      const res = await fetch(`/api/games/${gameId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      const respondedAt = performance.now();
      if (!res.ok) {
        const json = await res.json().catch(() => ({})) as { error?: string };
        setLastError(json.error ?? "Action failed");
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { version?: number; events?: GameEvent[]; view?: unknown };
      // Unmounted, or the game changed (RUN IT BACK) while this request was out: apply nothing.
      if (!mountedRef.current || !isCurrentGame(gameIdRef.current, gameId)) return;
      // Our own batch comes with the response; it is paired with the view fetched next.
      if (json.events?.length) offerEvents(json.version, json.events);
      // The response carries our own view: show it without a second round trip. A missing or
      // unexpected one falls back to GET /view, the authority (as does an older/newer race).
      const own = ownViewFromAction(json, { gameId, profileId });
      let shown: boolean;
      if (own.kind === "ok") {
        const ok =
          acceptView({
            currentGameId: gameIdRef.current,
            responseGameId: gameId,
            shownVersion: shownVersionRef.current,
            incomingVersion: own.data.version,
          }) && isNewerPush(shownVersionRef.current, own.data.version);
        if (ok) applyView(own.data);
        // Not newer: a broadcast already showed this version (or a later one): nothing to fetch.
        shown = ok;
      } else {
        shown = await fetchView();
      }
      // Measurement (DEV-557): after the move is fully handled, sampled, numbers only, never throws.
      try {
        reportMoveTiming({
          kind: "own",
          actionMs: respondedAt - sentAt,
          serverMs: parseServerTimingTotal(res.headers.get("server-timing")),
          // Not shown by this fetch (a broadcast got there first): no view time to report.
          viewMs: shown ? performance.now() - sentAt : null,
        });
      } catch {
        // ignore
      }
    } catch {
      setLastError("Network error — try again");
    }
  }, [gameId, profileId, fetchView, applyView, offerEvents]);

  // ── realtime subscription ────────────────────────────────────────────────
  // Goes through the shared room channel (see roomChannel.ts): the lobby listens on the same
  // topic, and removing a channel here must not tear down the lobby's listener.
  // A new game starts its versions over: forget the old game's held events and shown version.
  // A layout effect, so it runs in the commit itself: a regular effect ran a step later, and in
  // that gap an old game's response still passed `acceptView` (and its failure could release the
  // new game's held events).
  useLayoutEffect(() => {
    gameIdRef.current = gameId;
    shownVersionRef.current = null;
    held.clear();
  }, [gameId, held]);

  useEffect(() => {
    mountedRef.current = true;
    // Initial fetch
    void fetchView();

    pushLiveRef.current = false;
    pushLostRef.current = false;
    lastUpdateRef.current = null;
    const timers = waitTimers.current;

    const unsubscribe = subscribeRoom(roomId, {
      onUpdate: (update) => {
        // Only react to updates for our game
        if (update.gameId && update.gameId !== gameId) return;
        // Surface events to the consumer (stickers, sounds, play log) paired with their view.
        if (update.events?.length) offerEvents(update.version, update.events);
        // F2 (perf): skip the refetch when this broadcast isn't newer than the view we already
        // hold (the echo of our own action, or a view the private topic already delivered).
        const plan = planUpdate({
          updateVersion: update.version,
          shownVersion: shownVersionRef.current,
          pushLive: pushLiveRef.current,
        });
        if (plan === "ignore") return;
        const receivedAt = performance.now();
        if (update.version !== undefined) lastUpdateRef.current = { version: update.version, at: receivedAt };
        const fetchAndReport = () =>
          void fetchView().then((ok) => {
            if (!ok) return;
            try {
              reportMoveTiming({ kind: "remote", viewMs: performance.now() - receivedAt, via: "fetch" });
            } catch {
              // ignore
            }
          });
        if (plan === "await-view") {
          // The view comes over the private per-player topic (same HTTP call as this update).
          // If it has not been shown after a grace period (lost, rejected, channel trouble),
          // fetch it like before.
          const wanted = update.version!;
          const t = setTimeout(() => {
            timers.delete(t);
            const shown = shownVersionRef.current;
            if (shown !== null && shown >= wanted) return;
            fetchAndReport();
          }, PUSH_WAIT_MS);
          timers.add(t);
          return;
        }
        fetchAndReport();
      },
      // Reconnected — refetch to catch up
      onSubscribed: () => void fetchView(),
    });

    // The pushed view of this player (private topic, see migration 0017). Anything unexpected
    // falls back to fetching /view, which stays the authority.
    const unsubscribeView = profileId
      ? subscribePlayerView(roomId, profileId, {
          onStatus: (status) => {
            if (status === "SUBSCRIBED") {
              pushLiveRef.current = true;
              // Back after a loss: pushes may have been missed meanwhile.
              if (pushLostRef.current) {
                pushLostRef.current = false;
                void fetchView();
              }
            } else if (isPushFailure(status)) {
              pushLiveRef.current = false;
              pushLostRef.current = true;
              if (!pushLoggedRef.current) {
                pushLoggedRef.current = true;
                console.warn(`[realtime] private view channel ${status}; refetching on every update instead`);
              }
            }
          },
          onView: (raw) => {
            const arrivedAt = performance.now();
            const checked = checkPushedView(raw, { gameId, profileId });
            if (checked.kind === "other-game") return;
            if (checked.kind === "invalid") {
              if (!pushLoggedRef.current) {
                pushLoggedRef.current = true;
                console.warn(`[realtime] pushed view rejected (${checked.reason}); fetching instead`);
              }
              void fetchView();
              return;
            }
            const { data } = checked;
            // The same guards as a fetch: this game, and not older than what is shown.
            if (
              !acceptView({
                currentGameId: gameIdRef.current,
                responseGameId: gameId,
                shownVersion: shownVersionRef.current,
                incomingVersion: data.version,
              }) ||
              !isNewerPush(shownVersionRef.current, data.version)
            ) {
              return;
            }
            applyView(data);
            // Remote move: from its broadcast arriving (the update, if it came first) to the view shown.
            const lu = lastUpdateRef.current;
            const start = lu && lu.version <= data.version ? Math.min(lu.at, arrivedAt) : arrivedAt;
            try {
              reportMoveTiming({ kind: "remote", viewMs: performance.now() - start, via: "push" });
            } catch {
              // ignore
            }
          },
        })
      : null;
    return () => {
      unsubscribe();
      unsubscribeView?.();
      pushLiveRef.current = false;
      timers.forEach(clearTimeout);
      timers.clear();
      mountedRef.current = false;
      // Unmount (or a new game): nothing held may fire later.
      heldTimers.forEach(clearTimeout);
      heldTimers.clear();
      held.clear();
    };
  }, [gameId, roomId, profileId, fetchView, applyView, offerEvents, held, heldTimers]);

  // ── visibility change refetch ─────────────────────────────────────────────
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void fetchView();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [fetchView]);

  // ── 15s safety poll ───────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => void fetchView(), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [fetchView]);

  const serverNow = useCallback(() => Date.now() + skewRef.current, []);

  // A drawn-card quick-play window (DEV-1172) is closed here when its time is up: the server
  // keeps it until the next move (see `closeDrawnWindow`).
  const [closedDrawn, setClosedDrawn] = useState<number | null>(null);
  const drawnDeadline = view?.steal?.kind === "drawn" ? view.steal.deadline : 0;
  useEffect(() => {
    if (!drawnDeadline) return;
    const id = setTimeout(() => setClosedDrawn(drawnDeadline), Math.max(0, drawnDeadline - serverNow()));
    return () => clearTimeout(id);
  }, [drawnDeadline, serverNow]);
  const shown = closeDrawnWindow(view, legal, closedDrawn);

  return { view: shown.view, seat, legal: shown.legal, send, resolving, lastError, serverNow };
}

"use client";

import { useEffect, useState } from "react";
import { WATCHERS_POLL_SECONDS } from "./limits";

/**
 * "N watching" for the players of a league game (spec 2.4): polls `GET /api/games/[id]/rail/watchers`
 * every 30 s while the tab is visible. Seated players only: the route answers 404 to anyone else
 * (and to a room that is not railable), which hides the chip. Inert with `enabled` false: no request.
 * Returns the count, or 0 when unknown (the chip is hidden at 0).
 */
export function useRailWatchers(gameId: string, enabled: boolean): number {
  const [watchers, setWatchers] = useState(0);

  useEffect(() => {
    if (!enabled || !gameId) return;
    let stopped = false;
    async function load() {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/rail/watchers`, { cache: "no-store" });
        if (stopped) return;
        if (!res.ok) {
          if (res.status === 404 || res.status === 401) setWatchers(0);
          return; // a hiccup keeps the last count
        }
        const body = (await res.json().catch(() => null)) as { watchers?: unknown } | null;
        if (!stopped && typeof body?.watchers === "number") setWatchers(Math.max(0, Math.floor(body.watchers)));
      } catch {
        // keep the last count
      }
    }
    void load();
    const id = setInterval(() => void load(), WATCHERS_POLL_SECONDS * 1000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [gameId, enabled]);

  return enabled ? watchers : 0;
}

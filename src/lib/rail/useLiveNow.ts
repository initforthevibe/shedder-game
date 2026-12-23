"use client";

import { useEffect, useState } from "react";
import { LIVE_POLL_SECONDS } from "./limits";
import { liveStripAfter, parseLiveBody, type LiveStripState } from "./liveStrip";

/**
 * The "Live now" list of a league (spec 2.2): fetched on load, then every 15 s while the tab is
 * visible (and once when it comes back). Null means "show nothing" (not loaded yet, or a 401, 404
 * or 429, which never become an error on screen).
 */
export function useLiveNow(leagueId: string, enabled: boolean): LiveStripState {
  const [state, setState] = useState<LiveStripState>(null);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    async function load() {
      if (document.visibilityState === "hidden") return;
      let result: Parameters<typeof liveStripAfter>[1];
      try {
        const res = await fetch(`/api/leagues/${encodeURIComponent(leagueId)}/live`, { cache: "no-store" });
        const games = res.ok ? parseLiveBody(await res.json().catch(() => null)) : null;
        result = res.ok && games ? { ok: true, games } : { ok: false, status: res.ok ? "network" : res.status };
      } catch {
        result = { ok: false, status: "network" };
      }
      if (!stopped) setState((prev) => liveStripAfter(prev, result));
    }
    void load();
    const id = setInterval(() => void load(), LIVE_POLL_SECONDS * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [leagueId, enabled]);

  return enabled ? state : null;
}

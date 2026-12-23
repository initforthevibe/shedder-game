"use client";

import { useEffect, useReducer, useState } from "react";
import { leagueErrorMessage, readJson, type Period } from "@/lib/leagues/view";
import { LeaderboardView, type LeaderboardData, type LeaderboardState } from "./LeaderboardView";

type FetchAction =
  | { type: "loading" }
  | { type: "ok"; data: LeaderboardData }
  | { type: "error"; message: string };

function fetchReducer(_state: LeaderboardState, action: FetchAction): LeaderboardState {
  switch (action.type) {
    case "loading":
      return { status: "loading" };
    case "ok":
      return { status: "ok", data: action.data };
    case "error":
      return { status: "error", message: action.message };
  }
}

/** Data loading for the league leaderboard; the markup lives in LeaderboardView. */
export default function Leaderboard({
  leagueId,
  currentUserId,
}: {
  leagueId: string;
  currentUserId: string;
}) {
  const [activePeriod, setActivePeriod] = useState<Period>("month");
  const [attempt, setAttempt] = useState(0);
  const [state, dispatch] = useReducer(fetchReducer, { status: "loading" });

  useEffect(() => {
    let cancelled = false;
    dispatch({ type: "loading" });
    fetch(`/api/leagues/${leagueId}/leaderboard?period=${activePeriod}`)
      .then(async (r) => {
        const json = r.ok ? ((await readJson(r)) as LeaderboardData | null) : null;
        if (cancelled) return;
        if (json && Array.isArray(json.rows)) {
          dispatch({ type: "ok", data: json });
        } else {
          dispatch({ type: "error", message: leagueErrorMessage("leaderboard", r.status) });
        }
      })
      .catch(() => {
        if (!cancelled) {
          dispatch({ type: "error", message: leagueErrorMessage("leaderboard", "network") });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [leagueId, activePeriod, attempt]);

  return (
    <LeaderboardView
      state={state}
      period={activePeriod}
      onPeriod={setActivePeriod}
      onRetry={() => setAttempt((n) => n + 1)}
      currentUserId={currentUserId}
    />
  );
}

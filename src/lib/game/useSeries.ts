"use client";

import { useEffect, useState } from "react";
import type { SeriesSnapshot } from "./series";

/**
 * The room's SHIT series snapshot for the game-over screen (DEV-541). Fetched once the game has
 * finished (the results were written in the same transaction as the finish, so the letters
 * already include this game) and kept per game id, so the next game never shows the last one's
 * letters. Null while loading, when the room runs no series, or when the request fails.
 */
export function useSeries(roomId: string, gameId: string, enabled: boolean): SeriesSnapshot | null {
  const [loaded, setLoaded] = useState<{ gameId: string; snapshot: SeriesSnapshot } | null>(null);

  useEffect(() => {
    if (!enabled || !roomId) return;
    let cancelled = false;
    fetch(`/api/rooms/${roomId}/series`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: (SeriesSnapshot & { on?: boolean }) | null) => {
        if (cancelled || !json || json.on === false) return;
        setLoaded({
          gameId,
          snapshot: { letters: json.letters ?? {}, over: !!json.over, officialShitheadId: json.officialShitheadId ?? null },
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [roomId, gameId, enabled]);

  return enabled && loaded?.gameId === gameId ? loaded.snapshot : null;
}

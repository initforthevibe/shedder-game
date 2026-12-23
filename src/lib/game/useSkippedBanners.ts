"use client";

import { useEffect, useRef, useState } from "react";
import type { GameEvent } from "@/engine/types";
import type { GameView } from "@/engine/view";
import { SKIPPED_BANNER_MS, skippedSeats } from "./skipped";

/**
 * Which seats show a "Skipped" banner now: seat -> the batch number that skipped it. A new batch
 * that skips seats (skippedSeats) adds them, decided while rendering, once per batch number (the
 * batch seen at mount counts too, as for the other moments). Each banner clears itself after
 * SKIPPED_BANNER_MS; a newer skip of the same seat replaces its key, so its 2 s start again.
 */
export function useSkippedBanners(lastEvents: { events: GameEvent[]; seq: number } | undefined, view: GameView): Record<number, number> {
  const seq = lastEvents?.seq ?? null;
  const [seen, setSeen] = useState<number | null>(null);
  const [banners, setBanners] = useState<Record<number, number>>({});
  if (lastEvents && seq !== seen) {
    setSeen(seq);
    const seats = skippedSeats(lastEvents.events, view);
    if (seats.length > 0) {
      setBanners((prev) => {
        const next = { ...prev };
        for (const s of seats) next[s] = lastEvents.seq;
        return next;
      });
    }
  }

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    for (const [seatKey, key] of Object.entries(banners)) {
      const id = `${seatKey}:${key}`;
      if (timers.current.has(id)) continue;
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          setBanners((prev) => {
            if (prev[Number(seatKey)] !== key) return prev;
            const next = { ...prev };
            delete next[Number(seatKey)];
            return next;
          });
        }, SKIPPED_BANNER_MS),
      );
    }
  }, [banners]);
  useEffect(() => {
    const map = timers.current;
    return () => {
      // Forget the ids too: under StrictMode the effects run again after this cleanup, and a
      // remembered id would stop the banner's timer from being set again (it would never clear).
      map.forEach(clearTimeout);
      map.clear();
    };
  }, []);

  return banners;
}

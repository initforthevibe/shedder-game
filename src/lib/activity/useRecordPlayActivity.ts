"use client";

import { useEffect, useRef } from "react";
import type { GameView } from "@/engine/view";
import { shouldTrackFinish } from "@/lib/analytics/helpers";
import type { ActivityMode } from "./mode";
import { recordPlayActivity } from "./record";

/**
 * Counts a finished practice or journey game once, when the view is seen to change into "finished"
 * (the same rule as game_finished: opening or reloading a finished game counts nothing) and the
 * viewer is seated. `mode` null (live games, spectators) counts nothing.
 */
export function useRecordPlayActivity(input: { view: GameView | null; mode: ActivityMode | null; exited?: boolean }): void {
  const { view, mode } = input;
  const prevPhase = useRef<string | null>(null);
  const phase = input.exited ? "finished" : view?.phase ?? null;
  const seated = view !== null && view.youSeat !== null;

  useEffect(() => {
    if (phase === null) return;
    if (mode !== null && seated && shouldTrackFinish(prevPhase.current, phase)) void recordPlayActivity(mode);
    prevPhase.current = phase;
  }, [phase, mode, seated]);
}

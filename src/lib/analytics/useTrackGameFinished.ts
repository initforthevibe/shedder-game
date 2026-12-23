"use client";

import { useEffect, useRef } from "react";
import type { GameView } from "@/engine/view";
import { finishProps, rulesetOf, shouldTrackFinish } from "./helpers";
import { track } from "./track";

/**
 * Reports game_finished once, for the viewer, when a game is seen to change into "finished".
 * Opening or reloading an already finished game reports nothing (the first phase seen is never
 * a change), and a spectator reports nothing. The previous phase lives in a ref that is only
 * touched inside the effect, so re-renders, view refetches and Strict Mode's second effect run
 * all see an unchanged phase and stay quiet.
 */
export function useTrackGameFinished(input: {
  view: GameView | null;
  practice: boolean;
}): void {
  const { view, practice } = input;
  const prevPhase = useRef<string | null>(null);
  const phase = view?.phase ?? null;
  const finishedOrder = view?.finishedOrder;
  const config = view?.config;
  const youSeat = view?.youSeat ?? null;
  const myId = view && youSeat !== null ? (view.seats[youSeat]?.playerId ?? "") : "";

  useEffect(() => {
    if (phase === null) return;
    if (shouldTrackFinish(prevPhase.current, phase)) {
      const props = finishProps({
        finishedOrder,
        myId,
        mode: practice ? "practice" : "live",
        ruleset: rulesetOf(config),
      });
      if (props) track("game_finished", props);
    }
    prevPhase.current = phase;
  }, [phase, finishedOrder, myId, practice, config]);
}

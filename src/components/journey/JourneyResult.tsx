"use client";

import { useEffect, useRef, useState } from "react";
import type { journeyTracker } from "@/lib/analytics/journey";
import type { Star } from "@/lib/journey/difficulty";
import { ZERO_POWER_UPS, type PowerUpCounts } from "@/lib/journey/powerUps";
import { journeyResult } from "@/lib/journey/result";
import type { JourneyProgress } from "@/lib/journey/progress";
import { getSeenRewards, markRewardsSeen, recordJourneyWin } from "@/lib/journey/store";
import { JourneyResultView } from "./JourneyResultView";
import { useLayoutKind } from "./useLayoutKind";

/**
 * The container behind the journey result screen: works out the result from the progress at the start
 * of the game, records the best score or boss clear, remembers the rewards it showed and sends the anonymous journey_won,
 * journey_passed or journey_lost event, once. Save at exit, even while the last-card animation is playing.
 */
export function JourneyResult({
  level,
  star,
  finishedOrder,
  players,
  revealed,
  onRecorded,
  onFinish,
  before,
  onRetry,
  onRoad,
  seriesLine,
  used = ZERO_POWER_UPS,
}: {
  level: number;
  star: Star;
  finishedOrder: readonly string[];
  players: number;
  revealed: boolean;
  onRecorded: () => void;
  onFinish: ReturnType<typeof journeyTracker>["finish"];
  /** The progress when this game started. */
  before: JourneyProgress;
  onRetry: (clean: boolean) => void;
  onRoad: () => void;
  /** A series level (DEV-714): the final series score, shown under the title. */
  seriesLine?: string;
  /** Tricks actually used for scoring. */
  used?: PowerUpCounts;
}) {
  const { desktop } = useLayoutKind();
  // Computed once, from what the device had shown before this screen: marking rewards seen below
  // must not make them vanish on the next render.
  const [result] = useState(() => journeyResult({ level, star, finishedOrder, players, before, seen: getSeenRewards(), used }));

  const done = useRef(false);
  useEffect(() => {
    if (done.current || !result) return;
    done.current = true;
    if (result.won) recordJourneyWin(level, result.progressValue);
    onFinish(result, used);
    onRecorded();
  }, [result, level, used, onRecorded, onFinish]);

  const seen = useRef(false);
  useEffect(() => {
    if (!revealed || !result?.won || seen.current) return;
    seen.current = true;
    markRewardsSeen(result.rewards);
  }, [revealed, result]);

  if (!result || !revealed) return null;
  return (
    <JourneyResultView
      result={result}
      desktop={desktop}
      seriesLine={seriesLine}
      onRoad={onRoad}
      onRetry={result.canRetry ? () => onRetry(result.won) : undefined}
    />
  );
}

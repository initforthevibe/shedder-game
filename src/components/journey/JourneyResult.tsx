"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics/track";
import type { Star } from "@/lib/journey/difficulty";
import { totalUsed, ZERO_POWER_UPS, type PowerUpCounts } from "@/lib/journey/powerUps";
import { recordSpent } from "@/lib/journey/powerUpStore";
import { journeyResult } from "@/lib/journey/result";
import type { JourneyProgress } from "@/lib/journey/progress";
import { getSeenRewards, markRewardsSeen, recordJourneyWin } from "@/lib/journey/store";
import { JourneyResultView } from "./JourneyResultView";
import { useLayoutKind } from "./useLayoutKind";

/**
 * The container behind the journey result screen: works out the result from the progress at the start
 * of the game, records the win (when you finished first, or passed a soft level by not finishing
 * last, DEV-713), remembers the rewards it showed and sends the anonymous journey_won,
 * journey_passed or journey_lost event, once. Mounts when the table's game-over
 * would have shown, so it waits for a running showdown like the practice screen does.
 */
export function JourneyResult({
  level,
  star,
  finishedOrder,
  before,
  onRetry,
  onRoad,
  seriesLine,
  used = ZERO_POWER_UPS,
}: {
  level: number;
  star: Star;
  finishedOrder: readonly string[];
  /** The progress when this game started. */
  before: JourneyProgress;
  onRetry: (star: Star) => void;
  onRoad: () => void;
  /** A series level (DEV-714): the final series score, shown under the title. */
  seriesLine?: string;
  /** The power-ups the game (or the whole series) used (DEV-1165): spent only when the level counts. */
  used?: PowerUpCounts;
}) {
  const { desktop } = useLayoutKind();
  // Computed once, from what the device had shown before this screen: marking rewards seen below
  // must not make them vanish on the next render.
  const [result] = useState(() => journeyResult({ level, star, finishedOrder, before, seen: getSeenRewards(), used }));

  const done = useRef(false);
  useEffect(() => {
    if (done.current || !result) return;
    done.current = true;
    const place = result.place;
    const powerUps = totalUsed(used);
    if (result.won) {
      // A soft pass records progress exactly like a win (DEV-713), so unlocks, rewards and sync are unchanged.
      recordJourneyWin(level, star);
      markRewardsSeen(result.rewards);
      // The one place power-ups are spent (DEV-1165): only a counted level, once. Quit, reload and a loss spend nothing.
      recordSpent(result.spend);
      track(result.passedOnly ? "journey_passed" : "journey_won", { level, star, place, powerUps });
    } else {
      track("journey_lost", { level, star, place, powerUps });
    }
  }, [result, level, star, used]);

  if (!result) return null;
  return (
    <JourneyResultView
      result={result}
      desktop={desktop}
      seriesLine={seriesLine}
      onRoad={onRoad}
      onRetry={result.retryStar !== null ? () => onRetry(result.retryStar as Star) : undefined}
    />
  );
}

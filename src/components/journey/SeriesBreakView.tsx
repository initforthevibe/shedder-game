"use client";

import { useEffect, useId, useRef } from "react";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import type { JourneyLevel } from "@/lib/journey/levels";
import { seriesGameNumber, seriesHeadline, seriesScore, type SeriesState } from "@/lib/journey/series";

/**
 * Between two games of a best-of-3 journey series (DEV-714): who won the game just played, the
 * series score and Next game. Losing a game is not losing the run, so there is no Try again here;
 * Back to the road quits the level (the series lives in memory and starts over next time). A modal
 * dialog like the result screen; focus lands on Next game.
 */
export function SeriesBreakView({
  level,
  series,
  names,
  youId = "you",
  onNextGame,
  onRoad,
  autoFocus = true,
  desktop = false,
}: {
  level: JourneyLevel;
  /** The series after the game just finished (not decided yet). */
  series: SeriesState;
  names: Readonly<Record<string, string>>;
  youId?: string;
  onNextGame: () => void;
  onRoad: () => void;
  autoFocus?: boolean;
  desktop?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const last = series.games[series.games.length - 1];
  const lastWinner = last?.[0];
  const youWonGame = lastWinner === youId;
  const rows = seriesScore(series, names);

  useEffect(() => {
    if (!autoFocus) return;
    panelRef.current?.querySelector<HTMLElement>("[data-main] button")?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <FeltPage className="fixed inset-0 z-50 flex min-h-0! items-center justify-center bg-ft-shadow/90! p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-full w-full flex-col overflow-y-auto overscroll-contain rounded-[28px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624] outline-none ${desktop ? "max-w-[480px] gap-4 p-6" : "max-w-[360px] gap-3 p-4"}`}
      >
        <div className="flex flex-col items-center gap-1.5 text-center">
          <p className="m-0 text-[13px] font-extrabold uppercase tracking-[0.08em] opacity-80">
            Level {level.id}: {level.title}
          </p>
          <h2 id={titleId} className={`m-0 font-ft-display font-normal leading-none ${desktop ? "text-[40px]" : "text-[32px]"} ${youWonGame ? "text-ft-gold" : "text-ft-text"}`}>
            {youWonGame ? `Game ${series.games.length} is yours!` : `${names[lastWinner ?? ""] ?? "They"} took game ${series.games.length}`}
          </h2>
          <p className="m-0 text-[15px] font-bold opacity-85">{seriesHeadline(series, youId, names)}</p>
        </div>

        <ul aria-label="Series score" className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((r) => (
            <li
              key={r.id}
              data-series-row={r.id}
              className={`flex items-center justify-between rounded-2xl border-[3px] border-ft-ink px-3.5 py-2 ${r.id === youId ? "bg-ft-cream text-ft-ink" : "bg-ft-hero text-white"}`}
            >
              <span className="text-[16px] font-extrabold">{r.name}</span>
              <span className="flex items-center gap-1.5" aria-label={`${r.wins} of 2 wins`}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    className={`size-5 rounded-full border-[3px] border-ft-ink ${i < r.wins ? "bg-ft-gold" : "bg-ft-felt"}`}
                  />
                ))}
              </span>
            </li>
          ))}
        </ul>

        <p className="m-0 text-center text-[14px] font-bold opacity-80">First to 2 wins takes the level. One lost game is not the end.</p>

        <div data-main className="flex">
          <PillButton variant="primary" className="min-h-12 w-full" onClick={onNextGame}>
            {`Deal game ${seriesGameNumber(series)}`}
          </PillButton>
        </div>
        <PillButton variant="secondary" className="min-h-12 w-full" onClick={onRoad}>
          Back to the road
        </PillButton>
      </div>
    </FeltPage>
  );
}

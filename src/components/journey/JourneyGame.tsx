"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { journeyTracker } from "@/lib/analytics/journey";
import GameTableView from "@/components/play/GameTableView";
import type { GameEvent } from "@/engine/types";
import { addCounts, inventoryUsed, seriesBrought, ZERO_POWER_UPS, type PowerUpCounts } from "@/lib/journey/powerUps";
import type { JourneyProgress } from "@/lib/journey/progress";
import { YOU } from "@/lib/journey/result";
import { backdropFor } from "@/lib/journey/roadView";
import { bossSkinFor } from "@/lib/table/skins";
import {
  createSeries,
  seriesDone,
  seriesFinishOrder,
  seriesGameNumber,
  seriesReducer,
  seriesScoreText,
  type SeriesState,
} from "@/lib/journey/series";
import type { JourneyTable } from "@/lib/journey/table";
import { useJourneyGame } from "@/lib/game/useJourneyGame";
import { TrickButton } from "./TrickButton";
import type { Challenge } from "@/lib/journey/tricks";
import { JourneyResult } from "./JourneyResult";
import { SeriesBreakView } from "./SeriesBreakView";
import { useLayoutKind } from "./useLayoutKind";

import type { DealRecovery } from "@/lib/game/practiceRecovery";
import type { JourneySave } from "@/lib/journey/recovery";

interface Recovery {
  resume?: JourneySave;
  save: (snapshot: JourneySave | null) => void;
}

interface Callbacks {
  onUnlock: (ids: Challenge[]) => void;
  onRetry: (clean: boolean) => void;
  onRoad: () => void;
}

/**
 * One journey level on the practice table (DEV-594): the same `GameTableView` shell as
 * `PracticeGame`, fed by `useJourneyGame`, with the level's backdrop dimmed behind the table and
 * the journey result screen in place of the practice game-over. Unranked and offline. A series
 * level (DEV-714) plays its games one after another, with the score between them, and shows the
 * result only once the series is decided.
 */
export default function JourneyGame({
  table,
  before,
  resume,
  save: persist,
  analytics,
  onRoad,
  onRetry,
  onUnlock,
}: {
  table: JourneyTable;
  analytics: boolean;
  /** The progress when this game started (the result screen compares against it). */
  before: JourneyProgress;
} & Callbacks & Recovery) {
  const [tracker] = useState(() => journeyTracker(table, before, resume, analytics));
  const save: Recovery["save"] = snapshot => {
    persist(snapshot);
    if (snapshot) tracker.checkpoint(snapshot.deal.state);
  };
  const callbacks = {
    onUnlock,
    onFinish: tracker.finish,
    onRoad: () => { tracker.quit(); onRoad(); },
    onRetry: (clean: boolean) => { tracker.retry(clean); onRetry(clean); },
  };
  if (table.format.kind === "series") return <JourneySeries resume={resume} save={save} table={table} before={before} {...callbacks} />;
  return (
    <JourneyTableGame
      table={table}
      recovery={{ resume: resume?.deal, save: (deal) => save({ table, before, deal }) }}
      renderGameOver={(finishedOrder, used, revealed) => (
        <JourneyResult onRecorded={() => save(null)} players={table.seats.length} revealed={revealed} level={table.level.id} star={table.star} finishedOrder={finishedOrder} before={before} used={used} {...callbacks} />
      )}
      onUnlock={callbacks.onUnlock}
      onQuit={callbacks.onRoad}
    />
  );
}

/** One game of a level: the table, and what replaces the game-over. A new key deals a new game. */
function JourneyTableGame({
  table,
  title,
  recovery,
  renderGameOver,
  onUnlock,
  onQuit,
}: {
  table: JourneyTable;
  /** The table title; defaults to "Level N · Title". */
  title?: string;
  recovery: DealRecovery;
  /** Includes Tricks used before an interruption. */
  renderGameOver: (finishedOrder: readonly string[], used: PowerUpCounts, revealed: boolean) => ReactNode;
  onUnlock: Callbacks["onUnlock"];
  onQuit: () => void;
}) {
  const [lastEvents, setLastEvents] = useState<{ events: GameEvent[]; seq: number }>({ events: [], seq: 0 });
  const seqRef = useRef(0);
  const onEvents = useCallback((events: GameEvent[]) => {
    setLastEvents({ events, seq: ++seqRef.current });
  }, []);

  const game = useJourneyGame(table, onEvents, recovery);
  useEffect(() => {
    if (game.earned?.length) onUnlock(game.earned);
  }, [game.earned, onUnlock]);
  const used = inventoryUsed(table.brought, game.view?.myPowerUps, game.startJokerDealt);
  if (game.tricks) used.otherUses = game.tricks.used.length;

  return (
    <div className="relative">
      <GameTableView
        game={game}
        tableExtra={game.tricks && table.equipped?.length && !game.view?.finishedOrder.includes(YOU) ? (
          <TrickButton options={game.tricks} equipped={table.equipped} play={game.playStoryTrick} />
        ) : null}
        lastEvents={lastEvents}
        players={table.seats}
        roomId="journey"
        hostId=""
        previousHolderId={null}
        currentUserId="you"
        disableChat
        trackFinish={false}
        activityMode="journey"
        backdrop={backdropFor(table.level.id) ?? undefined}
        forcedSkin={bossSkinFor(table.level.id) ?? undefined}
        tableTitle={title ?? `Level ${table.level.id} · ${table.level.title}`}
        onQuit={onQuit}
        finishOnExit={table.format.kind !== "series"}
        renderGameOver={({ finishedOrder, revealed }) => renderGameOver(finishedOrder, used, revealed)}
      />
    </div>
  );
}

/**
 * A best-of-3 level (DEV-714): the score is saved alongside each deal. Each game is a fresh table (a new
 * key); after a game that does not decide the series the break screen shows the score and deals
 * the next one. Once someone has 2 wins the journey result shows, computed from the series order
 * (`seriesFinishOrder`: you first only when you won the series), so the level counts only for a
 * won series. Quitting goes back to the road and drops the series.
 */
function JourneySeries({ table, before, resume, save, ...callbacks }: { table: JourneyTable; before: JourneyProgress; onFinish: ReturnType<typeof journeyTracker>["finish"] } & Callbacks & Recovery) {
  const { desktop } = useLayoutKind();
  const players = useMemo(() => table.seats.map((s) => s.profile_id), [table.seats]);
  const names = useMemo(() => Object.fromEntries(table.seats.map((s) => [s.profile_id, s.display_name])), [table.seats]);
  const [series, setSeries] = useState<SeriesState>(() => resume?.series?.score ?? createSeries(players, table.format.bestOf ?? 3));
  // Best of 3 shares one pool (DEV-1165): what the finished games used so far.
  const [usedSoFar, setUsedSoFar] = useState<PowerUpCounts>(resume?.series?.used ?? ZERO_POWER_UPS);
  const gameTable = useMemo(
    () => ({ ...table, brought: seriesBrought(table.brought, usedSoFar, series.games.length) }),
    [table, usedSoFar, series.games.length],
  );

  const title = `Level ${table.level.id} · Game ${seriesGameNumber(series)} of ${series.bestOf} · ${seriesScoreText(series, names)}`;

  return (
    <JourneyTableGame
      key={series.games.length}
      table={gameTable}
      recovery={{
        resume: resume?.series?.score.games.length === series.games.length ? resume.deal : undefined,
        save: (deal) => save({ table, before, deal, series: { score: series, used: usedSoFar } }),
      }}
      title={title}
      onUnlock={callbacks.onUnlock}
      onQuit={callbacks.onRoad}
      renderGameOver={(finishedOrder, used, revealed) => {
        const after = seriesReducer(series, { type: "gameFinished", finishedOrder });
        const total = addCounts(usedSoFar, used);
        if (seriesDone(after)) {
          return (
            <JourneyResult
              onRecorded={() => save(null)}
              players={table.seats.length}
              revealed={revealed}
              level={table.level.id}
              star={table.star}
              finishedOrder={seriesFinishOrder(after, YOU) ?? finishedOrder}
              before={before}
              seriesLine={`Series: ${seriesScoreText(after, names)}`}
              used={total}
              {...callbacks}
            />
          );
        }
        return (
          <SeriesBreakView
            level={table.level}
            series={after}
            names={names}
            youId={YOU}
            desktop={desktop}
            onNextGame={() => {
              setUsedSoFar(total);
              setSeries(after);
            }}
            onRoad={callbacks.onRoad}
          />
        );
      }}
    />
  );
}

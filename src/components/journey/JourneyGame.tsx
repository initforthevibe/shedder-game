"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import GameTableView from "@/components/play/GameTableView";
import type { GameEvent } from "@/engine/types";
import type { Star } from "@/lib/journey/difficulty";
import { addCounts, gameUsed, seriesBrought, ZERO_POWER_UPS, type PowerUpCounts } from "@/lib/journey/powerUps";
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
import { JourneyResult } from "./JourneyResult";
import { SeriesBreakView } from "./SeriesBreakView";
import { useLayoutKind } from "./useLayoutKind";

interface Callbacks {
  onRetry: (star: Star) => void;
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
  ...callbacks
}: {
  table: JourneyTable;
  /** The progress when this game started (the result screen compares against it). */
  before: JourneyProgress;
} & Callbacks) {
  if (table.format.kind === "series") return <JourneySeries table={table} before={before} {...callbacks} />;
  return (
    <JourneyTableGame
      table={table}
      renderGameOver={(finishedOrder, used) => (
        <JourneyResult level={table.level.id} star={table.star} finishedOrder={finishedOrder} before={before} used={used} {...callbacks} />
      )}
      onQuit={callbacks.onRoad}
    />
  );
}

/** One game of a level: the table, and what replaces the game-over. A new key deals a new game. */
function JourneyTableGame({
  table,
  title,
  renderGameOver,
  onQuit,
}: {
  table: JourneyTable;
  /** The table title; defaults to "Level N · Title". */
  title?: string;
  /** `used`: the power-ups this game used (all its events, plus a dealt Starting Joker). */
  renderGameOver: (finishedOrder: readonly string[], used: PowerUpCounts) => ReactNode;
  onQuit: () => void;
}) {
  const [lastEvents, setLastEvents] = useState<{ events: GameEvent[]; seq: number }>({ events: [], seq: 0 });
  const seqRef = useRef(0);
  // Every event of this game (a new key deals a new game, so this starts empty): the power-ups used are counted from all of them.
  const [allEvents, setAllEvents] = useState<GameEvent[]>([]);
  const onEvents = useCallback((events: GameEvent[]) => {
    setLastEvents({ events, seq: ++seqRef.current });
    setAllEvents((prev) => [...prev, ...events]);
  }, []);

  const game = useJourneyGame(table, onEvents);

  return (
    <div className="relative">
      <GameTableView
        game={game}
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
        renderGameOver={({ finishedOrder }) => renderGameOver(finishedOrder, gameUsed(allEvents, game.startJokerDealt))}
      />
    </div>
  );
}

/**
 * A best-of-3 level (DEV-714): the series lives here, in memory. Each game is a fresh table (a new
 * key); after a game that does not decide the series the break screen shows the score and deals
 * the next one. Once someone has 2 wins the journey result shows, computed from the series order
 * (`seriesFinishOrder`: you first only when you won the series), so the level counts only for a
 * won series. Quitting goes back to the road and drops the series.
 */
function JourneySeries({ table, before, ...callbacks }: { table: JourneyTable; before: JourneyProgress } & Callbacks) {
  const { desktop } = useLayoutKind();
  const players = useMemo(() => table.seats.map((s) => s.profile_id), [table.seats]);
  const names = useMemo(() => Object.fromEntries(table.seats.map((s) => [s.profile_id, s.display_name])), [table.seats]);
  const [series, setSeries] = useState<SeriesState>(() => createSeries(players, table.format.bestOf ?? 3));
  // Best of 3 shares one pool (DEV-1165): what the finished games used so far.
  const [usedSoFar, setUsedSoFar] = useState<PowerUpCounts>(ZERO_POWER_UPS);
  const gameTable = useMemo(
    () => ({ ...table, brought: seriesBrought(table.brought, usedSoFar, series.games.length) }),
    [table, usedSoFar, series.games.length],
  );

  const title = `Level ${table.level.id} · Game ${seriesGameNumber(series)} of ${series.bestOf} · ${seriesScoreText(series, names)}`;

  return (
    <JourneyTableGame
      key={series.games.length}
      table={gameTable}
      title={title}
      onQuit={callbacks.onRoad}
      renderGameOver={(finishedOrder, used) => {
        const after = seriesReducer(series, { type: "gameFinished", finishedOrder });
        const total = addCounts(usedSoFar, used);
        if (seriesDone(after)) {
          return (
            <JourneyResult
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

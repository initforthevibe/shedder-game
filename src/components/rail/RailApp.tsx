"use client";

import { useEffect, useMemo, useState } from "react";
import { mergeRailPlayers } from "@/lib/game/railClient";
import GameTableView from "@/components/play/GameTableView";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { track } from "@/lib/analytics/track";
import { useRailGame, type UseRailGameOptions } from "@/lib/game/useRailGame";
import { RailBanner } from "./RailBanner";
import { RailGameOverView } from "./RailGameOverView";
import { RailStateView } from "./RailStateView";

export interface RailAppProps {
  leagueId: string;
  gameId: string;
  /** The league's members as the table draws them (every seated player of a railable game is one). */
  players: PlayerInfo[];
  /** The signed-in viewer: the rail chat shows their own messages as theirs. */
  currentUserId: string;
  /**
   * A member of the league, or a guest (a signed-in non-member watching a public league's rail). A
   * guest gets the "You're a guest" banner with a Join key and their chat messages carry the
   * Guest badge. The server decides what either may do; this only changes what the screen says.
   */
  audience?: "member" | "guest";
  /**
   * Where the viewer came from: the league's Live now strip, a shared link, or (a guest) a public
   * league. No ids.
   */
  source: "live_strip" | "link" | "public_league";
  /** Slice A's push subscription and other test seams; the defaults poll. */
  rail?: UseRailGameOptions;
}

/**
 * The spectator screen (DEV-600): a read-only table for someone watching a live game of a league: a
 * member, or a guest when the league is public and confirmed it. Opens `GET /api/games/[id]/rail`
 * (who may watch is enforced there, with one 404 for everything else), shows the table through the shared `GameTableView` in its rail mode, and handles the states
 * around it: loading, not allowed, rail full, ended, a next game and reconnecting. Never imports the
 * player channels (the per-player view topic, the room update topic, the room chat): a spectator must
 * not. Live pushes come only from the rail topic, through `useRailGame`.
 */
export default function RailApp({ leagueId, gameId, players, currentUserId, audience = "member", source, rail }: RailAppProps) {
  // "Try again" remounts the screen: a fresh open of the rail.
  const [attempt, setAttempt] = useState(0);
  return (
    <RailScreen
      key={`${gameId}:${attempt}`}
      leagueId={leagueId}
      gameId={gameId}
      players={players}
      currentUserId={currentUserId}
      audience={audience}
      source={source}
      rail={rail}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

function RailScreen({ leagueId, gameId, players, currentUserId, audience = "member", source, rail, onRetry }: RailAppProps & { onRetry: () => void }) {
  const { game, state, lastEvents } = useRailGame(gameId, rail);
  // The fetch names the seated players itself; the page's list covers the first paint and members.
  const tablePlayers = useMemo(() => mergeRailPlayers(state.payload?.players, players), [state.payload?.players, players]);
  const leagueHref = `/leagues/${leagueId}`;
  const guest = audience === "guest";
  const nextGameHref = state.nextGameId ? `/leagues/${leagueId}/watch/${state.nextGameId}` : null;

  // Anonymous: where the viewer came from, never an id.
  useEffect(() => {
    track("rail_started", { source });
  }, [source]);

  if (state.status === "failed") {
    const kind = state.failure ?? "error";
    return (
      <RailStateView
        kind={kind}
        leagueHref={leagueHref}
        signInHref={`/login?next=${encodeURIComponent(`/leagues/${leagueId}/watch/${gameId}`)}`}
        onRetry={onRetry}
      />
    );
  }
  const finished = game.view?.phase === "finished";
  if (state.status === "ended" && !finished) return <RailStateView kind="ended" leagueHref={leagueHref} />;
  if (!game.view) return <RailStateView kind="loading" leagueHref={leagueHref} />;

  return (
    <GameTableView
      game={game}
      lastEvents={lastEvents}
      players={tablePlayers}
      roomId=""
      railRoomId={state.payload?.roomId}
      currentUserId={currentUserId}
      railGuest={guest}
      gameId={gameId}
      trackFinish={false}
      tableTitle="On the rail"
      railStrip={
        <RailBanner
          leaveHref={leagueHref}
          watchers={state.watchers}
          reconnecting={state.status === "reconnecting"}
          nextGameHref={nextGameHref}
          // A guest on a public league's rail: the key opens the league page, which owns the join.
          guestJoin={guest ? { href: leagueHref, kind: "join" } : null}
        />
      }
      renderGameOver={({ finishedOrder, players: shown }) => (
        <RailGameOverView finishedOrder={finishedOrder} players={shown} leagueHref={leagueHref} nextGameHref={nextGameHref} />
      )}
    />
  );
}

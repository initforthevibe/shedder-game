"use client";

import { useCallback, useRef, useState } from "react";
import { useGame } from "@/lib/game/useGame";
import type { GameEvent } from "@/engine/types";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { TrickButton } from "@/components/journey/TrickButton";
import type { PersonalView } from "@/lib/game/privateTricks";
import { TrickPicker } from "./TrickPicker";
import GameTableView from "./GameTableView";
import type { RailAudience } from "@/lib/rail/lobbyNotice";

interface GameTableProps {
  gameId: string;
  roomId: string;
  players?: PlayerInfo[];
  hostId?: string;
  currentUserId?: string;
  /** Room code, shown by the new phone table. */
  roomCode?: string;
  /** Loser of the previous round in this room; wears the mascot until this round names a new one. */
  previousHolderId?: string | null;
  /** Called once when this game finishes, with the loser's profile id. */
  onFinished?: (loserId: string) => void;
  /** Game-over "Back to lobby": the parent shows the room lobby for this player. */
  onBackToLobby?: () => void;
  /** The room plays a SHIT series: the game-over screen shows the letters. */
  seriesOn?: boolean;
  /** The room is a league room whose host left watching on and whose seats are all members: "N watching" and the optional Rail tab. */
  leagueRail?: boolean;
  /** Who can watch, for the table menu's words. */
  railAudience?: RailAudience;
}

export default function GameTable({
  gameId,
  roomId,
  players = [],
  hostId = "",
  currentUserId = "",
  roomCode,
  previousHolderId = null,
  onFinished,
  onBackToLobby,
  seriesOn = false,
  leagueRail = false,
  railAudience = "members",
}: GameTableProps) {
  // Turn the driver's push-style onEvents into a bumping signal the view reacts to.
  const [lastEvents, setLastEvents] = useState<{ events: GameEvent[]; seq: number }>({
    events: [],
    seq: 0,
  });
  const seqRef = useRef(0);
  const onEvents = useCallback((events: GameEvent[]) => {
    setLastEvents({ events, seq: ++seqRef.current });
  }, []);

  const game = useGame(gameId, roomId, onEvents, currentUserId || undefined);

  const view = game.view as PersonalView | null;
  if (view?.selection) {
    return <TrickPicker key={gameId} config={view.config} seats={view.seats.length}
      selection={view.selection} deadline={view.turnDeadline} now={game.serverNow}
      error={game.lastError} confirm={pair => game.send({ type: "equip", pair })} />;
  }
  return (
    <GameTableView
      tableExtra={view?.myTricks && <TrickButton {...view.myTricks} play={move => void game.send({ type: "trick", move })} />}
      game={game}
      lastEvents={lastEvents}
      players={players}
      roomId={roomId}
      gameId={gameId}
      hostId={hostId}
      currentUserId={currentUserId}
      roomCode={roomCode}
      previousHolderId={previousHolderId}
      onFinished={onFinished}
      onBackToLobby={onBackToLobby}
      seriesOn={seriesOn}
      leagueRail={leagueRail}
      railAudience={railAudience}
    />
  );
}

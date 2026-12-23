"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { buildRoomConfig } from "@/lib/game/config";
import { usePracticeGame } from "@/lib/game/usePracticeGame";
import GameTableView from "@/components/play/GameTableView";
import type { GameEvent } from "@/engine/types";
import type { GameConfigState } from "@/components/play/GameConfigControls";
import { configInput } from "@/lib/game/customRuleset";
import type { PracticeSeat } from "@/lib/game/practiceBots";

export default function PracticeGame({
  config,
  tax,
  players,
  previousHolderId,
  onQuit,
  onPlayAgain,
}: {
  config: GameConfigState;
  tax?: { winnerId: string; shitheadId: string };
  /** You, then bot-1..bot-n (1 to 3 bots, DEV-1257), drawn by the page (drawPracticeTable). */
  players: PracticeSeat[];
  previousHolderId: string | null;
  onQuit: () => void;
  onPlayAgain: (finishedOrder: string[]) => void;
}) {
  const ruleConfig = useMemo(
    () => buildRoomConfig(configInput(config)),
    [config],
  );

  const [lastEvents, setLastEvents] = useState<{ events: GameEvent[]; seq: number }>({ events: [], seq: 0 });
  const seqRef = useRef(0);
  const onEvents = useCallback((events: GameEvent[]) => {
    setLastEvents({ events, seq: ++seqRef.current });
  }, []);

  // The engine seats exactly the bots at this table (the hook reads them once; the page keys a
  // new PracticeGame per deal). GameTableView applies the mascot swap itself.
  const botIds = useMemo(() => players.slice(1).map((p) => p.profile_id), [players]);
  const game = usePracticeGame(ruleConfig, onEvents, tax, { botIds });

  return (
    <div className="relative">
      <GameTableView
        game={game}
        lastEvents={lastEvents}
        players={players}
        roomId="practice"
        hostId=""
        previousHolderId={previousHolderId}
        currentUserId="you"
        disableChat
        activityMode="practice"
        onPlayAgain={() => onPlayAgain(game.view?.finishedOrder ?? [])}
        onQuit={onQuit}
      />
    </div>
  );
}

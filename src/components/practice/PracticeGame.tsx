"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { buildRoomConfig } from "@/lib/game/config";
import { TrickButton } from "../journey/TrickButton";
import { TrickPicker } from "../play/TrickPicker";
import { reserveJokers, type Pick } from "@/lib/game/privateTricks";
import { trickGrant } from "@/lib/journey/tricks";
import { tableGrants } from "@/lib/game/tableTricks";
import { usePracticeGame } from "@/lib/game/usePracticeGame";
import GameTableView from "@/components/play/GameTableView";
import type { GameEvent } from "@/engine/types";
import type { GameConfigState } from "@/components/play/GameConfigControls";
import { configInput } from "@/lib/game/customRuleset";
import type { PracticeSeat } from "@/lib/game/practiceBots";

interface Props {
  config: GameConfigState;
  tax?: { winnerId: string; shitheadId: string };
  /** You, then bot-1..bot-n (1 to 3 bots, DEV-1257), drawn by the page (drawPracticeTable). */
  players: PracticeSeat[];
  previousHolderId: string | null;
  onQuit: () => void;
  onPlayAgain: (finishedOrder: string[]) => void;
}

export default function PracticeGame(props: Props) {
  const [pair, setPair] = useState<Pick>();
  if (props.config.tableTricks && !pair) {
    return <TrickPicker config={buildRoomConfig(configInput(props.config))} seats={props.players.length}
      confirm={setPair} quit={props.onQuit} />;
  }
  return <Deal {...props} pair={pair} />;
}

function Deal({ config, tax, players, previousHolderId, onQuit, onPlayAgain, pair }: Props & { pair?: Pick }) {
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
  const powerUps = tableGrants(ruleConfig, players.length);
  if (powerUps && pair) powerUps[0] = trickGrant(pair);
  const game = usePracticeGame(ruleConfig, onEvents, tax, {
    botIds, powerUps, equipped: pair,
    setup: pair?.includes("startJokers") ? s => reserveJokers(s, [0]) : undefined,
  });

  return (
    <div className="relative">
      <GameTableView
        game={game}
        tableExtra={pair && game.tricks && !game.view?.finishedOrder.includes("you") &&
          <TrickButton options={game.tricks} equipped={pair} play={game.playStoryTrick} />}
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

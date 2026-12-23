"use client";

import { GameOver } from "@/components/table/GameOver";

/**
 * The felt game-over screen in a 320x568 phone frame (the screen is `fixed`, so the frame
 * carries a transform to contain it). Four players, the shithead wearing the mascot. Winner
 * (the live host: Run it back), shithead (practice: Play again and Quit) and bystander (a live
 * guest: waiting for the host). The buttons only pretend here, except that Run it back would
 * really post to a room, so the host frame uses an id that does not exist.
 */
const PLAYERS = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
  { profile_id: "p3", display_name: "Joris Longname I", avatar: "shithead" },
];
const ORDER = ["p0", "p1", "p2", "p3"];
const noop = () => {};

function Frame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
      <figcaption className="max-w-[320px]">{caption}</figcaption>
      <div className="relative h-[568px] w-[320px] overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-felt shadow-[0_6px_0_#0d0624] [transform:translateZ(0)]">
        {children}
      </div>
    </figure>
  );
}

export function GameOverStates() {
  return (
    <div className="flex flex-wrap items-start gap-8">
      <Frame caption="You won, and you host: Run it back, Back to lobby, then New table and Home.">
        <GameOver finishedOrder={ORDER} players={PLAYERS} roomId="styleguide" hostId="p0" currentUserId="p0" autoFocus={false} onBackToLobby={noop} />
      </Frame>
      <Frame caption="You are the shithead, practising: Play again, Quit and Home.">
        <GameOver
          finishedOrder={ORDER}
          players={PLAYERS}
          roomId="styleguide"
          hostId="p3"
          currentUserId="p3"
          onPlayAgain={noop}
          onQuit={noop}
          autoFocus={false}
        />
      </Frame>
      <Frame caption="SHIT series, game over, not the end: letters under each name, the new letter in red on the shithead's row.">
        <GameOver
          finishedOrder={ORDER}
          players={PLAYERS}
          roomId="styleguide"
          hostId="p0"
          currentUserId="p0"
          autoFocus={false}
          onBackToLobby={noop}
          series={{ letters: { p1: 1, p2: 2, p3: 3 }, over: false, officialShitheadId: null }}
        />
      </Frame>
      <Frame caption="SHIT series over, you are the official shithead (host: the deal key starts a new series).">
        <GameOver
          finishedOrder={ORDER}
          players={PLAYERS}
          roomId="styleguide"
          hostId="p3"
          currentUserId="p3"
          autoFocus={false}
          onBackToLobby={noop}
          series={{ letters: { p0: 1, p2: 2, p3: 4 }, over: true, officialShitheadId: "p3" }}
        />
      </Frame>
      <Frame caption="SHIT series over, a guest: somebody else is the official shithead, waiting for the host.">
        <GameOver
          finishedOrder={ORDER}
          players={PLAYERS}
          roomId="styleguide"
          hostId="p0"
          currentUserId="p1"
          autoFocus={false}
          onBackToLobby={noop}
          series={{ letters: { p0: 1, p2: 2, p3: 4 }, over: true, officialShitheadId: "p3" }}
        />
      </Frame>
      <Frame caption="Somewhere in the middle, a guest: waiting for the host, with Back to lobby, New table and Home.">
        <GameOver finishedOrder={ORDER} players={PLAYERS} roomId="styleguide" hostId="p0" currentUserId="p2" autoFocus={false} onBackToLobby={noop} />
      </Frame>
    </div>
  );
}

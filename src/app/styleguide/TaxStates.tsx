"use client";

import { useState } from "react";
import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import { StatusStrip } from "@/components/table/StatusStrip";
import { TaxBar } from "@/components/table/TaxBar";
import { TaxTakePanel } from "@/components/table/TaxCards";
import { NO_TAX_PICK, pickGive, pickTake, type TaxPick } from "@/components/table/taxPick";

/**
 * The stupid tax on the phone table, built from the real pieces on a 320px frame: the
 * winner's view (the shithead's cards in the centre to take from, your own cards to give,
 * a Swap button that wakes when both are picked) and the watcher's view (the shithead's seat
 * highlighted, the timer, no buttons). The clock is frozen: 4:32 left in the first, 0:20
 * (red) in the second. Tap cards to pick; Swap only pretends here.
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};

const PLAYERS: PlayerInfo[] = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
];
const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });

const seat = (i: number, over: Partial<SeatView>): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: false, handCount: 3, holeCount: 3, faceUp: [], ...over }) as unknown as SeatView;

const MINE = seat(0, { hand: [c("a", "4", "H")], faceUp: [c("m1", "K", "S"), c("m2", "9", "D"), c("m3", "A", "C")] });
const SHITHEAD = seat(1, { faceUp: [c("s1", "Q", "H"), c("s2", "7", "S"), c("s3", "J", "D")] });
const mkLegal = (canStupidTax: boolean): LegalActions => ({
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax, canBlockJoker: false, canExtraDraw: false,
});
const legal = mkLegal(true);
const watcher = mkLegal(false);

function Frame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
      <figcaption className="max-w-[320px]">{caption}</figcaption>
      <div className="flex w-[320px] flex-col overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-felt shadow-[0_6px_0_#0d0624]">
        {children}
      </div>
    </figure>
  );
}

const seatProps = {
  isActive: false,
  isSwapPhase: false,
  finishedOrder: [] as string[],
  turnDeadline: 0,
  turnMs: 0,
  serverNow,
};

function Winner() {
  const [pick, setPick] = useState<TaxPick>(NO_TAX_PICK);
  return (
    <Frame caption="Winner: pick a card to take (red) and one to give (teal); Swap wakes when both are picked">
      <div className="flex min-h-[270px] flex-col items-center justify-between px-1.5 pb-3 pt-4">
        <OpponentSeat {...seatProps} seatView={SHITHEAD} player={PLAYERS[1]} layout="horizontal" taxShithead />
        <TaxTakePanel
          name="Mara"
          faceUp={SHITHEAD.faceUp}
          holeCount={SHITHEAD.holeCount}
          pick={pick}
          onTake={(z, i) => setPick((p) => pickTake(p, z, i))}
        />
        <MyPlace
          {...seatProps}
          mySeat={MINE}
          player={PLAYERS[0]}
          legal={legal}
          isMyTurn={false}
          selected={[]}
          swapFaceUpId={null}
          onToggleCard={noop}
          onSwapSelectFaceUp={noop}
          onBlindFlip={noop}
          tax={{ role: "winner", pick, onGive: (z, i) => setPick((p) => pickGive(p, z, i)) }}
        />
      </div>
      <StatusStrip text="Take one of Mara's cards, give one of yours" othersPlaying={false} tall wrap />
      <TaxBar isWinner seat={0} pick={pick} deadline={NOW + 272_000} serverNow={serverNow} send={async () => {}} />
      <div className="h-3" />
    </Frame>
  );
}

function Watcher({ iAmShithead }: { iAmShithead: boolean }) {
  return (
    <Frame caption={iAmShithead ? "You pay the tax: your seat is highlighted, no buttons" : "Bystander: the shithead's seat is highlighted, no buttons"}>
      <div className="flex min-h-[270px] flex-col items-center justify-between px-1.5 pb-3 pt-4">
        {iAmShithead ? (
          <OpponentSeat {...seatProps} seatView={seat(1, { faceUp: SHITHEAD.faceUp })} player={PLAYERS[1]} layout="horizontal" />
        ) : (
          <OpponentSeat {...seatProps} seatView={SHITHEAD} player={PLAYERS[1]} layout="horizontal" taxShithead />
        )}
        <span />
        <MyPlace
          {...seatProps}
          mySeat={iAmShithead ? { ...MINE, faceUp: SHITHEAD.faceUp } : MINE}
          player={PLAYERS[0]}
          legal={watcher}
          isMyTurn={false}
          selected={[]}
          swapFaceUpId={null}
          onToggleCard={noop}
          onSwapSelectFaceUp={noop}
          onBlindFlip={noop}
          tax={iAmShithead ? { role: "shithead" } : undefined}
        />
      </div>
      <StatusStrip
        text={iAmShithead ? "Mara is taking one of your cards" : "Mara is collecting the stupid tax"}
        othersPlaying={false}
        tall
        wrap
      />
      <TaxBar isWinner={false} seat={0} pick={NO_TAX_PICK} deadline={NOW + 20_000} serverNow={serverNow} send={async () => {}} />
      <div className="h-3" />
    </Frame>
  );
}

export function TaxStates() {
  return (
    <div className="flex flex-wrap gap-6" data-testid="tax-states">
      <Winner />
      <Watcher iAmShithead={false} />
      <Watcher iAmShithead />
    </div>
  );
}

"use client";

import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import { FeltSeatReaction, SeatAvatar } from "@/components/table/parts";
import type { SeatPosition } from "@/components/table/seatLayout";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/**
 * A reaction bubble on each seat, as the table places it (your place and the side seats above,
 * the across seat beside), alone and with the Shithead ribbon, at phone and desktop sizes: the
 * tail's tip sits on the avatar's centre line. Your place's bubble keeps its lean away from the
 * Burned counter; only its tail moves. Last, a bubble below a character (not used by a seat yet).
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};
const REACTION = { url: "/emotes/laughing.jpg", key: 1 };

const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });
const seat = (i: number, over: Partial<SeatView> = {}): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: true, handCount: 4, holeCount: 3, faceUp: [c(`b${i}a`, "Q", "H"), c(`b${i}b`, "7", "S"), c(`b${i}c`, "J", "D")], ...over }) as unknown as SeatView;
const LEGAL: LegalActions = {
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};
const player = (i: number, ribbon: boolean): PlayerInfo => ({
  profile_id: `p${i}`,
  display_name: i === 0 ? "Pascal" : ["", "Botley", "Ada", "Spadezilla"][i],
  avatar: ribbon ? "shithead" : ["gorilla", "frog", "punk", "chicken"][i],
});

type Who = "bottom" | Exclude<SeatPosition, "bottom">;
const WHO: { key: Who; label: string }[] = [
  { key: "bottom", label: "You" },
  { key: "left", label: "Left seat" },
  { key: "across", label: "Across" },
  { key: "right", label: "Right seat" },
];

function SeatAt({ who, ribbon }: { who: Who; ribbon: boolean }) {
  if (who === "bottom") {
    return (
      <MyPlace
        mySeat={seat(0, { hand: [c("bh1", "4", "H")] })}
        player={player(0, ribbon)}
        legal={LEGAL}
        isActive
        isMyTurn
        isSwapPhase={false}
        selected={[]}
        swapFaceUpId={null}
        onToggleCard={noop}
        onSwapSelectFaceUp={noop}
        onBlindFlip={noop}
        finishedOrder={[]}
        turnDeadline={NOW + 20_000}
        turnMs={30_000}
        serverNow={serverNow}
        reaction={REACTION}
      />
    );
  }
  const i = who === "left" ? 1 : who === "across" ? 2 : 3;
  return (
    <OpponentSeat
      seatView={seat(i)}
      player={player(i, ribbon)}
      layout={who === "across" ? "horizontal" : "vertical"}
      position={who}
      isActive={false}
      isSwapPhase={false}
      finishedOrder={[]}
      turnDeadline={NOW + 20_000}
      turnMs={30_000}
      serverNow={serverNow}
      reaction={REACTION}
      reactionPlacement={who === "across" ? "side" : "above"}
      reactionLean={who === "left" ? "start" : who === "right" ? "end" : "center"}
    />
  );
}

function Cell({ label, testId, children }: { label: string; testId?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text" data-testid={testId}>
      <div data-table-col className="flex min-h-[220px] items-end justify-center rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-16 pb-3 pt-[150px]">
        {children}
      </div>
      <span>{label}</span>
    </div>
  );
}

function TierRow({ tier }: { tier: SizeTier }) {
  return (
    <TableSizesProvider value={tableSizes(tier)}>
      <div className="flex flex-col gap-4" data-testid={`bubble-${tier}`}>
        <p className="font-ft-display text-[16px] text-ft-text">{tier}</p>
        {WHO.map(({ key, label }) => (
          <div key={key} className="flex flex-wrap items-end gap-4">
            <Cell label={`${label}: alone`} testId={`bubble-${tier}-${key}`}>
              <SeatAt who={key} ribbon={false} />
            </Cell>
            <Cell label={`${label}: ribbon`} testId={`bubble-${tier}-${key}-ribbon`}>
              <SeatAt who={key} ribbon />
            </Cell>
          </div>
        ))}
      </div>
    </TableSizesProvider>
  );
}

export function BubbleSeatStates() {
  return (
    <div className="flex flex-col gap-10" data-testid="bubble-states">
      <TierRow tier="phone" />
      <TierRow tier="desktop" />
      <div className="flex flex-col items-start gap-2 font-ft-body text-[13px] text-ft-text">
        <div data-table-col className="flex rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-14 pb-[150px] pt-3">
          <span className="relative flex">
            <FeltSeatReaction hold placement="below" reaction={REACTION} />
            <SeatAvatar value="frog" active={false} />
          </span>
        </div>
        <span>Below a character</span>
      </div>
    </div>
  );
}

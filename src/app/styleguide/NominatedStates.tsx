"use client";

import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import type { SeatPosition } from "@/components/table/seatLayout";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/**
 * The "nominated" marker (an Ace nomination waiting for an answer): your place and each opponent
 * position, alone, wearing the Shithead ribbon, and with a reaction bubble (held still), one row
 * per size tier. The hand jabs unless reduced motion is on. The phone row follows the window
 * height (40px avatars under 720px tall, 52px from there).
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};

const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });
const seat = (i: number, over: Partial<SeatView> = {}): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: true, handCount: 4, holeCount: 3, faceUp: [c(`n${i}a`, "Q", "H"), c(`n${i}b`, "7", "S"), c(`n${i}c`, "J", "D")], ...over }) as unknown as SeatView;

const LEGAL: LegalActions = {
  playableCardIds: [], canPickUp: true, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};
const REACTION = { url: "/emotes/crying.jpg", key: 1 };

type Variant = "alone" | "ribbon" | "bubble";
const VARIANTS: { v: Variant; label: string }[] = [
  { v: "alone", label: "Alone" },
  { v: "ribbon", label: "With the ribbon" },
  { v: "bubble", label: "With a reaction" },
];
const player = (i: number, v: Variant): PlayerInfo => ({
  profile_id: `p${i}`,
  display_name: i === 0 ? "Pascal" : ["", "Botley", "Ada", "Spadezilla"][i],
  avatar: v === "ribbon" ? "shithead" : ["gorilla", "frog", "punk", "chicken"][i],
});

function Mine({ v }: { v: Variant }) {
  return (
    <MyPlace
      mySeat={seat(0, { hand: [c("h1", "4", "H")] })}
      player={player(0, v)}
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
      reaction={v === "bubble" ? REACTION : undefined}
      nominated
    />
  );
}

function Opp({ v, position }: { v: Variant; position: Exclude<SeatPosition, "bottom"> }) {
  const i = position === "left" ? 1 : position === "across" ? 2 : 3;
  return (
    <OpponentSeat
      seatView={seat(i)}
      player={player(i, v)}
      layout={position === "across" ? "horizontal" : "vertical"}
      position={position}
      isActive
      isSwapPhase={false}
      finishedOrder={[]}
      turnDeadline={NOW + 20_000}
      turnMs={30_000}
      serverNow={serverNow}
      reaction={v === "bubble" ? REACTION : undefined}
      reactionPlacement={position === "across" ? "side" : "above"}
      reactionLean={position === "left" ? "start" : position === "right" ? "end" : "center"}
      nominated
    />
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text">
      <div className="flex min-h-[200px] items-end justify-center rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-12 pb-3 pt-[120px]">
        {children}
      </div>
      <span>{label}</span>
    </div>
  );
}

const WHO = [
  { key: "bottom", label: "You" },
  { key: "left", label: "Left seat" },
  { key: "across", label: "Across" },
  { key: "right", label: "Right seat" },
] as const;

function TierRow({ tier }: { tier: SizeTier }) {
  return (
    <TableSizesProvider value={tableSizes(tier)}>
      <div className="flex flex-col gap-4" data-testid={`nominated-${tier}`}>
        <p className="font-ft-display text-[16px] text-ft-text">{tier}</p>
        {WHO.map(({ key, label }) => (
          <div key={key} className="flex flex-wrap items-end gap-4" data-testid={`nominated-${tier}-${key}`}>
            {VARIANTS.map(({ v, label: vl }) => (
              <Cell key={v} label={`${label}: ${vl}`}>
                {key === "bottom" ? <Mine v={v} /> : <Opp v={v} position={key} />}
              </Cell>
            ))}
          </div>
        ))}
      </div>
    </TableSizesProvider>
  );
}

export function NominatedStates() {
  return (
    <div className="flex flex-col gap-10" data-testid="nominated-states">
      <TierRow tier="phone" />
      <TierRow tier="desktop" />
      <TierRow tier="desktopLg" />
    </div>
  );
}

"use client";

import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import type { JokerRole } from "@/components/table/parts";
import type { SeatPosition } from "@/components/table/seatLayout";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/**
 * The joker stand-off marks (jokerMarks): the receiver (the hand and a red "Will eat shit") and
 * the aggressor (a blue "Aggressor"), on your place and each opponent position, alone and with the
 * Shithead ribbon, one row per size tier; then a whole table before and after a counter (both
 * marks move). The phone rows follow the window height (40px avatars under 720px tall, 52px from there).
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};

const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });
const seat = (i: number, over: Partial<SeatView> = {}): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: true, handCount: 4, holeCount: 3, faceUp: [c(`j${i}a`, "Q", "H"), c(`j${i}b`, "7", "S"), c(`j${i}c`, "J", "D")], ...over }) as unknown as SeatView;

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
const SEAT_OF: Record<Who, number> = { bottom: 0, left: 1, across: 2, right: 3 };

/** One seat. `active`: the thrower keeps the turn during the window (ring and timer). */
function SeatAt({ who, role, ribbon = false, active = false }: { who: Who; role?: JokerRole; ribbon?: boolean; active?: boolean }) {
  const i = SEAT_OF[who];
  if (who === "bottom") {
    return (
      <MyPlace
        mySeat={seat(0, { hand: [c("jh1", "4", "H")] })}
        player={player(0, ribbon)}
        legal={LEGAL}
        isActive={active}
        isMyTurn={false}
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
        joker={role}
      />
    );
  }
  return (
    <OpponentSeat
      seatView={seat(i)}
      player={player(i, ribbon)}
      layout={who === "across" ? "horizontal" : "vertical"}
      position={who}
      isActive={active}
      isSwapPhase={false}
      finishedOrder={[]}
      turnDeadline={NOW + 20_000}
      turnMs={30_000}
      serverNow={serverNow}
      reactionPlacement={who === "across" ? "side" : "above"}
      reactionLean={who === "left" ? "start" : who === "right" ? "end" : "center"}
      joker={role}
    />
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text">
      <div className="flex min-h-[200px] items-end justify-center rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt pb-3 pl-28 pr-12 pt-[120px]">
        {children}
      </div>
      <span>{label}</span>
    </div>
  );
}

const WHO: { key: Who; label: string }[] = [
  { key: "bottom", label: "You" },
  { key: "left", label: "Left seat" },
  { key: "across", label: "Across" },
  { key: "right", label: "Right seat" },
];
const CELLS: { role: JokerRole; ribbon: boolean; label: string }[] = [
  { role: "receiver", ribbon: false, label: "Receiver" },
  { role: "aggressor", ribbon: false, label: "Aggressor" },
  { role: "receiver", ribbon: true, label: "Receiver, ribbon" },
  { role: "aggressor", ribbon: true, label: "Aggressor, ribbon" },
];

/** A four-seat table in the felt's grid, with the given roles. */
function MiniTable({ roles, active, label }: { roles: Partial<Record<Who, JokerRole>>; active: Who; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text">
      <div className="grid grid-cols-[1fr_auto_1fr] grid-rows-[auto_auto_auto] items-center gap-x-6 gap-y-10 rounded-[36px] border-[3px] border-ft-ink bg-ft-panel px-8 pb-4 pt-12">
        <div className="col-span-3 justify-self-center">
          <SeatAt who="across" role={roles.across} active={active === "across"} />
        </div>
        <SeatAt who="left" role={roles.left} active={active === "left"} />
        <div className="size-16 rounded-[10px] border-2 border-dashed border-white/20" aria-hidden />
        <SeatAt who="right" role={roles.right} active={active === "right"} ribbon />
        <div className="col-span-3 justify-self-center">
          <SeatAt who="bottom" role={roles.bottom} active={active === "bottom"} />
        </div>
      </div>
      <span>{label}</span>
    </div>
  );
}

function TierRow({ tier }: { tier: SizeTier }) {
  return (
    <TableSizesProvider value={tableSizes(tier)}>
      <div className="flex flex-col gap-4" data-testid={`joker-${tier}`}>
        <p className="font-ft-display text-[16px] text-ft-text">{tier}</p>
        {WHO.map(({ key, label }) => (
          <div key={key} className="flex flex-wrap items-end gap-4" data-testid={`joker-${tier}-${key}`}>
            {CELLS.map((cell) => (
              <Cell key={cell.label} label={`${label}: ${cell.label}`}>
                <SeatAt who={key} role={cell.role} ribbon={cell.ribbon} />
              </Cell>
            ))}
          </div>
        ))}
        <div className="flex flex-wrap items-start gap-6" data-testid={`joker-${tier}-counter`}>
          <MiniTable roles={{ bottom: "aggressor", left: "receiver" }} active="bottom" label="You throw a joker: Left will eat" />
          <MiniTable roles={{ left: "aggressor", bottom: "receiver" }} active="bottom" label="Left counters: now you will eat" />
          <MiniTable roles={{ right: "aggressor", left: "receiver" }} active="bottom" label="Right (ribbon) counters Left" />
        </div>
      </div>
    </TableSizesProvider>
  );
}

export function JokerStandoffStates() {
  return (
    <div className="flex flex-col gap-10" data-testid="joker-states">
      <TierRow tier="phone" />
      <TierRow tier="desktop" />
      <TierRow tier="desktopLg" />
    </div>
  );
}

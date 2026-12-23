"use client";

import { useState } from "react";
import type { Card, GameEvent } from "@/engine/types";
import { southAfricanConfig } from "@/engine/types";
import type { GameView, SeatView } from "@/engine/view";
import { useSkippedBanners } from "@/lib/game/useSkippedBanners";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import type { SeatPosition } from "@/components/table/seatLayout";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/*
 * Seat states added after the felt table: the pulsing turn ring (and, below, the name tags and the
 * Skipped banner). Each frame uses the real seat pieces with sample props.
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};
const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });

export const sampleSeat = (i: number, over: Partial<SeatView> = {}): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: true, handCount: 4, holeCount: 3, faceUp: [c(`x${i}a`, "Q", "H"), c(`x${i}b`, "7", "S"), c(`x${i}c`, "J", "D")], ...over }) as unknown as SeatView;

const LEGAL: LegalActions = {
  playableCardIds: [], canPickUp: true, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};

export interface SampleSeatProps {
  position: SeatPosition;
  player: PlayerInfo;
  active?: boolean;
  tax?: boolean;
  nominated?: boolean;
  skipped?: boolean;
  out?: number;
}

/** One seat at `position` (bottom = your place), built from the real components. */
export function SampleSeat({ position, player, active = false, tax = false, nominated = false, skipped = false, out }: SampleSeatProps) {
  const i = Number(player.profile_id.slice(1));
  const finishedOrder = out !== undefined ? Array.from({ length: out + 1 }, (_, k) => (k === out ? player.profile_id : `z${k}`)) : [];
  if (position === "bottom") {
    return (
      <MyPlace
        mySeat={sampleSeat(i, { hand: [c("h1", "4", "H")], out: out !== undefined, ...(out !== undefined ? { holeCount: 0, faceUp: [] } : {}) })}
        player={player}
        legal={LEGAL}
        isActive={active}
        isMyTurn={active}
        isSwapPhase={false}
        selected={[]}
        swapFaceUpId={null}
        onToggleCard={noop}
        onSwapSelectFaceUp={noop}
        onBlindFlip={noop}
        finishedOrder={finishedOrder}
        turnDeadline={active ? NOW + 20_000 : 0}
        turnMs={30_000}
        serverNow={serverNow}
        tax={tax ? { role: "shithead" } : undefined}
        nominated={nominated}
        skipped={skipped}
      />
    );
  }
  return (
    <OpponentSeat
      seatView={sampleSeat(i, out !== undefined ? { out: true, handCount: 0, holeCount: 0, faceUp: [] } : {})}
      player={player}
      layout={position === "across" ? "horizontal" : "vertical"}
      position={position}
      isActive={active}
      isSwapPhase={false}
      finishedOrder={finishedOrder}
      turnDeadline={active ? NOW + 20_000 : 0}
      turnMs={30_000}
      serverNow={serverNow}
      reactionPlacement={position === "across" ? "side" : "above"}
      reactionLean={position === "left" ? "start" : position === "right" ? "end" : "center"}
      taxShithead={tax}
      nominated={nominated}
      skipped={skipped}
    />
  );
}

export function Frame({ label, children, testId }: { label: string; children: React.ReactNode; testId?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text" data-testid={testId}>
      <div className="flex min-h-[180px] items-end justify-center rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-10 pb-3 pt-[100px]">
        {children}
      </div>
      <span className="max-w-[260px] text-center">{label}</span>
    </div>
  );
}

const P = (i: number, name: string, avatar: string): PlayerInfo => ({ profile_id: `p${i}`, display_name: name, avatar });

/** The active seat's gold ring breathes (about 2 s); still under reduced motion. */
export function PulseStates() {
  const tiers: SizeTier[] = ["phone", "desktopLg"];
  return (
    <div className="flex flex-col gap-6" data-testid="pulse-states">
      {tiers.map((tier) => (
        <TableSizesProvider key={tier} value={tableSizes(tier)}>
          <div className="flex flex-wrap items-end gap-4">
            <Frame label={`${tier}: your turn`}>
              <SampleSeat position="bottom" player={P(0, "Pascal", "gorilla")} active />
            </Frame>
            <Frame label={`${tier}: active, wearing the ribbon`}>
              <SampleSeat position="left" player={P(1, "Botley", "shithead")} active />
            </Frame>
            <Frame label={`${tier}: active and nominated`}>
              <SampleSeat position="right" player={P(3, "Spadezilla", "chicken")} active nominated />
            </Frame>
            <Frame label={`${tier}: not active`}>
              <SampleSeat position="across" player={P(2, "Ada", "punk")} />
            </Frame>
          </div>
        </TableSizesProvider>
      ))}
    </div>
  );
}

/** "Skipped" (2 s on every skipped seat): alone, with the ribbon, and on a seat that was nominated. */
export function SkippedStates() {
  const tiers: SizeTier[] = ["phone", "desktopLg"];
  return (
    <div className="flex flex-col gap-6" data-testid="skipped-states">
      {tiers.map((tier) => (
        <TableSizesProvider key={tier} value={tableSizes(tier)}>
          <div className="flex flex-wrap items-end gap-4" data-testid={`skipped-${tier}`}>
            <Frame label={`${tier}: you, skipped`}>
              <SampleSeat position="bottom" player={P(0, "Pascal", "gorilla")} skipped />
            </Frame>
            <Frame label={`${tier}: left seat, skipped`}>
              <SampleSeat position="left" player={P(1, "Botley", "frog")} skipped />
            </Frame>
            <Frame label={`${tier}: across, skipped, wearing the ribbon`}>
              <SampleSeat position="across" player={P(2, "Ada", "shithead")} skipped />
            </Frame>
            <Frame label={`${tier}: right seat, skipped (the pill takes the nominated pill's place)`}>
              <SampleSeat position="right" player={P(3, "Spadezilla", "chicken")} skipped nominated />
            </Frame>
          </div>
        </TableSizesProvider>
      ))}
    </div>
  );
}

/** Name tags: every position, long names (truncated in the tag, full name in the seat's label), the active seat in gold. */
export function NameTagStates() {
  const tiers: SizeTier[] = ["phone", "desktop", "desktopLg"];
  return (
    <div className="flex flex-col gap-6" data-testid="nametag-states">
      {tiers.map((tier) => (
        <TableSizesProvider key={tier} value={tableSizes(tier)}>
          <div className="flex flex-wrap items-end gap-4" data-testid={`nametag-${tier}`}>
            <Frame label={`${tier}: you, your turn`}>
              <SampleSeat position="bottom" player={P(0, "Pascal", "gorilla")} active />
            </Frame>
            <Frame label={`${tier}: left, "Old Hippie", active`}>
              <SampleSeat position="left" player={P(1, "Old Hippie", "granny")} active />
            </Frame>
            <Frame label={`${tier}: across, "Poopy pants", ribbon`}>
              <SampleSeat position="across" player={P(2, "Poopy pants", "shithead")} />
            </Frame>
            <Frame label={`${tier}: right, a 20-character name, nominated`}>
              <SampleSeat position="right" player={P(3, "Bartholomew Wiggins", "neckbeard")} active nominated />
            </Frame>
            <Frame label={`${tier}: right, finished 2nd`}>
              <SampleSeat position="right" player={P(3, "Glitter", "disco")} out={1} />
            </Frame>
          </div>
        </TableSizesProvider>
      ))}
    </div>
  );
}


/**
 * The real useSkippedBanners with a button that feeds it a new batch "seat 0 plays an 8, seat 1 is
 * skipped": tap once and the pill shows 2 s; tap again within that time and the 2 s start again.
 */
export function SkippedRestartDemo() {
  // The batch seen at mount counts too (as at the table): the pill shows for 2 s when the page loads.
  const [batch, setBatch] = useState<{ events: GameEvent[]; seq: number }>({ events: DEMO_SKIP(0), seq: 0 });
  const banners = useSkippedBanners(batch, DEMO_VIEW);
  return (
    <div className="flex items-end gap-6" data-testid="skipped-restart">
      <button
        type="button"
        onClick={() =>
          setBatch((b) => ({
            seq: b.seq + 1,
            events: DEMO_SKIP(b.seq + 1),
          }))
        }
        className="ft-press ft-press-sm relative h-11 cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 font-ft-display text-[15px] text-ft-ink"
      >
        Skip Botley
      </button>
      <Frame label="Skipped again within 2 s: the 2 s start again">
        <SampleSeat position="left" player={P(1, "Botley", "frog")} skipped={banners[1] !== undefined} />
      </Frame>
    </div>
  );
}

/** Seat 0 plays an 8, seat 1 is skipped. */
const DEMO_SKIP = (n: number): GameEvent[] => [
  { type: "PLAYED", seat: 0, cards: [{ id: `e${n}`, rank: "8", suit: "S" }] },
  { type: "PLAYERS_SKIPPED", count: 1 },
];

/** A four-seat view where seat 0 has just played and seat 2 has the turn. */
const DEMO_VIEW = {
  youSeat: 0,
  seats: [0, 1, 2, 3].map((i) => sampleSeat(i)),
  drawCount: 10,
  pile: [],
  burnedCount: 0,
  direction: 1,
  activeSeat: 2,
  phase: "turn",
  finishedOrder: [],
  version: 1,
  interrupt: null,
  mustAnswerNomination: false,
  turnDeadline: 0,
  config: southAfricanConfig(1),
  steal: null,
  stupidTax: null,
} as unknown as GameView;

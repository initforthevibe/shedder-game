"use client";

import { useState } from "react";
import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { MyPlace } from "@/components/table/MyPlace";
import { OpponentSeat } from "@/components/table/OpponentSeat";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";

/**
 * The Shithead ribbon on the real seat pieces: your own place, the across seat and a side seat,
 * alone, with "Your turn" (or Ready), with a reaction bubble (held still), with a finishing place
 * and in the stupid tax (red ring, 10% larger). One row per size tier; the phone row follows the
 * window's height like the table does (40px avatars under 720px tall, 52px from there).
 */
const NOW = 1_000_000;
const serverNow = () => NOW;
const noop = () => {};

const ME: PlayerInfo = { profile_id: "p0", display_name: "Pascal", avatar: "shithead" };
const MARA: PlayerInfo = { profile_id: "p1", display_name: "Mara", avatar: "shithead" };
const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id, rank, suit });

const seat = (i: number, over: Partial<SeatView> = {}): SeatView =>
  ({ playerId: `p${i}`, out: false, lockedSwap: false, handCount: 5, holeCount: 3, faceUp: [c(`f${i}a`, "Q", "H"), c(`f${i}b`, "7", "S"), c(`f${i}c`, "J", "D")], ...over }) as unknown as SeatView;

const LEGAL: LegalActions = {
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};

const REACTION = { url: "/emotes/laughing.jpg", key: 1 };

type Variant = "alone" | "turn" | "bubble" | "place" | "tax";
const VARIANTS: { v: Variant; label: string }[] = [
  { v: "alone", label: "Alone" },
  { v: "turn", label: "Your turn / Ready" },
  { v: "bubble", label: "Reaction bubble" },
  { v: "place", label: "Finishing place" },
  { v: "tax", label: "Stupid tax" },
];

function Mine({ v }: { v: Variant }) {
  const mySeat = v === "place" ? seat(0, { out: true, holeCount: 0, faceUp: [], hand: [] }) : seat(0, { hand: [c("h1", "4", "H")] });
  return (
    <MyPlace
      mySeat={mySeat}
      player={ME}
      legal={LEGAL}
      isActive={v === "turn"}
      isMyTurn={v === "turn"}
      isSwapPhase={false}
      selected={[]}
      swapFaceUpId={null}
      onToggleCard={noop}
      onSwapSelectFaceUp={noop}
      onBlindFlip={noop}
      finishedOrder={v === "place" ? ["p2", "p0"] : []}
      turnDeadline={v === "turn" ? NOW + 20_000 : 0}
      turnMs={30_000}
      serverNow={serverNow}
      reaction={v === "bubble" ? REACTION : undefined}
      tax={v === "tax" ? { role: "shithead" } : undefined}
    />
  );
}

function Opp({ v, layout }: { v: Variant; layout: "horizontal" | "vertical" }) {
  const sv = v === "place" ? seat(1, { out: true, handCount: 0, holeCount: 0, faceUp: [] }) : seat(1, { lockedSwap: v === "turn" });
  return (
    <OpponentSeat
      seatView={sv}
      player={MARA}
      layout={layout}
      isActive={false}
      isSwapPhase={v === "turn"}
      finishedOrder={v === "place" ? ["p2", "p1"] : []}
      turnDeadline={0}
      turnMs={0}
      serverNow={serverNow}
      reaction={v === "bubble" ? REACTION : undefined}
      reactionPlacement={layout === "horizontal" ? "side" : "above"}
      reactionLean={layout === "vertical" ? "start" : undefined}
      taxShithead={v === "tax"}
    />
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 font-ft-body text-[13px] text-ft-text">
      <div className="flex min-h-[200px] items-end justify-center rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-6 pb-3 pt-[120px]">
        {children}
      </div>
      <span>{label}</span>
    </div>
  );
}

function TierRow({ tier }: { tier: SizeTier }) {
  return (
    <TableSizesProvider value={tableSizes(tier)}>
      <div className="flex flex-col gap-4" data-testid={`ribbon-${tier}`}>
        <p className="font-ft-display text-[16px] text-ft-text">{tier}</p>
        {(["mine", "across", "side"] as const).map((who) => (
          <div key={who} className="flex flex-wrap items-end gap-4" data-testid={`ribbon-${tier}-${who}`}>
            {VARIANTS.map(({ v, label }) => (
              <Cell key={v} label={`${who === "mine" ? "You" : who === "across" ? "Across" : "Side"}: ${label}`}>
                {who === "mine" ? <Mine v={v} /> : <Opp v={v} layout={who === "across" ? "horizontal" : "vertical"} />}
              </Cell>
            ))}
          </div>
        ))}
      </div>
    </TableSizesProvider>
  );
}

/** Your place with and without "Your turn" (normal and stupid tax): under 375px wide the cards beside it must not move. */
function OwnPair() {
  return (
    <div className="flex flex-wrap gap-4" data-testid="ribbon-own-pairs">
      {([false, true] as const).map((tax) =>
        ([false, true] as const).map((turn) => (
          <div
            key={`${tax}-${turn}`}
            data-testid={`ribbon-own-${tax ? "tax" : "mascot"}-${turn ? "turn" : "idle"}`}
            className="flex w-[300px] flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt pb-3 pt-14 font-ft-body text-[13px] text-ft-text"
          >
            <MyPlace
              mySeat={seat(0, { hand: [c("h1", "4", "H")] })}
              player={tax ? { ...ME, avatar: "gorilla" } : ME}
              legal={LEGAL}
              isActive={turn}
              isMyTurn={turn}
              isSwapPhase={false}
              selected={[]}
              swapFaceUpId={null}
              onToggleCard={noop}
              onSwapSelectFaceUp={noop}
              onBlindFlip={noop}
              finishedOrder={[]}
              turnDeadline={turn ? NOW + 20_000 : 0}
              turnMs={30_000}
              serverNow={serverNow}
              tax={tax ? { role: "shithead" } : undefined}
            />
            <span>{`${tax ? "Stupid tax" : "Mascot"}, ${turn ? "your turn" : "not your turn"}`}</span>
          </div>
        )),
      )}
    </div>
  );
}

/**
 * The across seat at the top of a felt with the table's own top padding and 3px border, normal and
 * in the stupid tax: the ribbon must stay inside the border at every phone height.
 */
function FeltEdge() {
  return (
    <div className="flex flex-wrap gap-4">
      {([false, true] as const).map((tax) => (
        <div
          key={String(tax)}
          data-testid={`ribbon-edge-${tax ? "tax" : "normal"}`}
          className="flex w-[300px] justify-center rounded-[28px] border-[3px] border-ft-ink bg-ft-felt px-1.5 pb-6 pt-3.5 [@media(max-height:600px)]:pt-2.5 [@media(min-height:720px)]:pt-5"
        >
          <Opp v={tax ? "tax" : "alone"} layout="horizontal" />
        </div>
      ))}
    </div>
  );
}

/** Flip the ribbon on a seat (here through the stupid tax) to check the avatar is not remounted. */
function Toggle() {
  const [on, setOn] = useState(false);
  return (
    <div className="flex items-end gap-6" data-testid="ribbon-toggle">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => setOn((x) => !x)}
        className="ft-press ft-press-sm relative h-11 cursor-pointer rounded-full border-[3px] border-ft-ink bg-ft-cream px-4 font-ft-display text-[15px] text-ft-ink"
      >
        Toggle ribbon
      </button>
      <div className="rounded-[20px] border-2 border-dashed border-white/15 bg-ft-felt px-6 pb-3 pt-10">
        <OpponentSeat
          seatView={seat(1)}
          player={{ ...MARA, avatar: "frog" }}
          layout="horizontal"
          isActive={false}
          isSwapPhase={false}
          finishedOrder={[]}
          turnDeadline={0}
          turnMs={0}
          serverNow={serverNow}
          taxShithead={on}
        />
      </div>
    </div>
  );
}

export function RibbonStates() {
  return (
    <div className="flex flex-col gap-10" data-testid="ribbon-states">
      <Toggle />
      <FeltEdge />
      <OwnPair />
      <TierRow tier="phone" />
      <TierRow tier="desktop" />
      <TierRow tier="desktopLg" />
    </div>
  );
}

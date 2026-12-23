"use client";

import { TrickBadge } from "./TrickBadge";
import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { cardDisplay } from "./cardDisplay";
import { STEAL_SEAT_LABEL, StealPill } from "./moments/BurnOverlay";
import type { StealRole } from "./moments/burnMoment";
import { useCleanCopy } from "@/lib/copy/useCleanCopy";
import { AvatarPill, jokerLabel, JokerPill, type JokerRole, NameTag, ProfileKey, SkippedPill, type BubbleLean, type BubblePlacement, FeltSeatReaction, ShitheadBalloon, MiniFan, SeatAvatar, SeatStamp, SeatTimer, Sliver, StaticCard } from "./parts";
import { isMascot, isWinner, nameFor, ordinal } from "./parts-helpers";
import { WinnerCrown } from "./WinnerCrown";
import { ShitheadRibbon } from "./ShitheadRibbon";
import { NominatedPointer } from "./NominatedPointer";
import type { SeatPosition } from "./seatLayout";
import { useTableSizes } from "./tableSizesContext";

/** Side seats overlap their table cards on narrow phones (see parts.tsx for the widths). */
const COMPACT_STEP =
  "[&+&]:-ml-2.5 [@media(min-width:360px)]:[&+&]:-ml-2 [@media(min-width:412px)]:[&+&]:ml-0";

/** An opponent's table cards at `xs` (`sm` on desktop): face-up cards on top of purple slivers for face-down ones. */
function SeatTableCards({
  faceUp,
  holeCount,
  compact = false,
}: {
  faceUp: Card[];
  holeCount: number;
  compact?: boolean;
}) {
  const sz = useTableSizes();
  const slots = Math.max(faceUp.length, holeCount);
  if (slots === 0) return null;
  const overlap = compact && sz.compactCards;
  const up = faceUp.map((c) => cardDisplay(c).label).join(", ");
  const label = [up && `Table cards: ${up}`, holeCount > 0 && `${holeCount} face-down`].filter(Boolean).join("; ");
  return (
    <span
      role="img"
      aria-label={label}
      className={`flex ${overlap ? "[@media(min-width:412px)]:gap-1" : "gap-1"}`}
    >
      {Array.from({ length: slots }, (_, i) => {
        const card = faceUp[i] ?? null;
        const hole = i < holeCount;
        return (
          <span key={i} className={`relative block pb-2 ${overlap ? COMPACT_STEP : ""}`} aria-hidden>
            {card && hole && <Sliver size={sz.oppCard} />}
            <span className="relative z-[1] block">
              <StaticCard card={card} size={sz.oppCard} faceDown={!card} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export interface OpponentSeatProps {
  seatView: SeatView;
  player: PlayerInfo | undefined;
  /** left/right stack vertically; across (and a spectator's bottom seat) is a horizontal strip. */
  layout: "vertical" | "horizontal";
  isActive: boolean;
  isSwapPhase: boolean;
  finishedOrder: string[];
  turnDeadline: number;
  turnMs: number;
  serverNow: () => number;
  reaction?: { url: string; key: number };
  /** Where the reaction pops (the top seat's goes beside it, clear of the deck). */
  reactionPlacement?: BubblePlacement;
  /** Which edge of the character the reaction lines up with (left seat `start`, right seat `end`). */
  reactionLean?: BubbleLean;
  /** The SHITHEAD! balloon key when it is showing on this seat. */
  announceKey?: number;
  /** Stupid tax: this seat pays it (red ring, a little larger, the Shithead ribbon). */
  taxShithead?: boolean;
  /** Where the seat sits on the felt (aims the "nominated" hand). Defaults from `layout`. */
  position?: SeatPosition;
  /** This seat is under an Ace nomination (nominatedSeat): a pink "Nominated" tag and a pointing hand. */
  nominated?: boolean;
  /** A skip just passed over this seat: a "Skipped" pill for 2 s (useSkippedBanners). */
  skipped?: boolean;
  /**
   * This seat's part in an open joker stand-off (jokerMarks): `receiver` (eats the pile if nobody
   * counters) gets the pointing hand and a red "Will eat shit" tag, `aggressor` (threw the latest
   * joker) a blue "Aggressor" tag. Either replaces the Nominated tag while it shows.
   */
  joker?: JokerRole;
  /** This seat's part in a burn moment's turn steal (moments/burnMoment.ts): a red "Stole the turn" or a pink "Turn stolen" pill. */
  steal?: StealRole;
  /** Opens this player's profile card (their avatar and name tag). Absent in practice: bots have no account. */
  onOpenProfile?: () => void;
}

export function OpponentSeat({
  seatView,
  player,
  layout,
  isActive,
  isSwapPhase,
  finishedOrder,
  turnDeadline,
  turnMs,
  serverNow,
  reaction,
  reactionPlacement,
  reactionLean,
  announceKey,
  taxShithead = false,
  position,
  nominated = false,
  skipped = false,
  joker,
  steal,
  onOpenProfile,
}: OpponentSeatProps) {
  const sz = useTableSizes();
  const clean = useCleanCopy();
  const name = nameFor(player);
  const finish = finishedOrder.indexOf(seatView.playerId);
  const out = seatView.out;
  const active = isActive && !out;
  const ready = isSwapPhase && seatView.lockedSwap;
  const n = seatView.handCount;
  // Last round's shithead (the mascot) and the stupid-tax shithead wear the ribbon.
  const ribbon = isMascot(player) || taxShithead;
  const jokerRole = out ? undefined : joker;
  const stealRole = out ? undefined : steal;
  const isNominated = nominated && !out && !jokerRole;
  const pos: SeatPosition = position ?? (layout === "horizontal" ? "across" : "left");

  const label = [
    name,
    `${n} ${n === 1 ? "card" : "cards"} in hand`,
    active && "their turn",
    out && (finish >= 0 ? `out, ${ordinal(finish)}` : "out"),
    ready && "ready",
    taxShithead && "pays the stupid tax",
    isNominated && "nominated",
    jokerRole && jokerLabel(jokerRole, clean),
    stealRole && STEAL_SEAT_LABEL[stealRole],
  ]
    .filter(Boolean)
    .join(", ");

  const lift = ribbon && (reactionPlacement ?? "above") === "above" ? sz.ribbonLift.opp : undefined;
  const who = (
    <span className="relative flex items-end">
      {reaction && <FeltSeatReaction reaction={reaction} placement={reactionPlacement} lean={reactionLean} lift={lift} />}
      {finish >= 0 && <SeatStamp tone="gold" className="bottom-0 -right-5 rotate-[8deg]!">{ordinal(finish)}</SeatStamp>}
      {/* Across seat: left of the character, overlapping its edge (above it would cross the felt's top edge).
          Side seats: above the character. While the ribbon owns the top, every seat shows a small teal
          check on the avatar's lower left instead (the mirror of the finishing place); "ready" is in
          the seat's label. */}
      {ready && ribbon && (
        <span
          aria-hidden
          data-ready-badge
          className={`pointer-events-none absolute -bottom-1 -left-1.5 z-[6] grid ${sz.badge} place-items-center rounded-full border-[2.5px] border-ft-ink bg-ft-teal font-ft-display leading-none text-ft-ink shadow-[2px_2px_0_#1a1340]`}
        >
          ✓
        </span>
      )}
      {ready && !ribbon && (
        <SeatStamp
          tone="teal"
          className={layout === "horizontal" ? "right-full top-2 -mr-4 -rotate-[6deg]!" : "-top-5 left-1/2 -translate-x-1/2 rotate-[6deg]!"}
        >
          Ready ✓
        </SeatStamp>
      )}
      {/* The balloon centres on the character itself, not on character + hand fan. On a short
          phone the across seat sits 10px under the felt's top edge, less than the ribbon's rise:
          there it nudges down 4px (a transform, so the layout does not move), and in the stupid tax it
          keeps its normal size (the red ring still marks it): the 10% scale would lift the ribbon over
          the edge again and push the ring into the name. */}
      <span className={layout === "horizontal" && ribbon ? "relative [@media(max-height:600px)]:translate-y-1" : "relative"}>
        <TrickBadge seat={seatView} name={name} position={pos} />
        {announceKey !== undefined && <ShitheadBalloon announceKey={announceKey} lift={ribbon ? sz.ribbonLift.opp : undefined} />}
        {/* Joker stand-off: the receiver's red pill and hand, or the aggressor's blue pill, in the same place.
            Nominated: a pink pill across the avatar's lower edge (nothing else lives there in play)
            and the pointing hand. The seat's label says "nominated". */}
        {skipped ? (
          <SkippedPill />
        ) : stealRole ? (
          <StealPill role={stealRole} />
        ) : jokerRole ? (
          <JokerPill role={jokerRole} />
        ) : (
          isNominated && <AvatarPill className="bg-ft-pink">Nominated</AvatarPill>
        )}
        {(isNominated || jokerRole === "receiver") && <NominatedPointer position={pos} sizeClass={sz.pointer.opp} />}
        <span
          className={
            taxShithead
              ? layout === "horizontal"
                ? "block scale-110 motion-safe:transition-transform [@media(max-height:600px)]:scale-100"
                : "block scale-110 motion-safe:transition-transform"
              : "block"
          }
          data-tax-shithead={taxShithead || undefined}
        >
          <ShitheadRibbon show={ribbon}>
            <span className={taxShithead ? "block rounded-full shadow-[0_0_0_4px_#e8372a]" : "block"}>
              <ProfileKey name={name} onOpen={onOpenProfile}>
                <SeatAvatar value={player?.avatar} active={active} />
              </ProfileKey>
            </span>
            <WinnerCrown show={isWinner(finishedOrder, seatView.playerId)} />
          </ShitheadRibbon>
        </span>
      </span>
      <MiniFan count={out ? 0 : n} />
    </span>
  );
  const nameEl = (
    <ProfileKey name={name} onOpen={onOpenProfile} className="block w-full">
      <NameTag name={name} active={active} maxClass={layout === "horizontal" ? sz.acrossTagMax : undefined} />
    </ProfileKey>
  );
  const timer = (
    <SeatTimer active={active} deadline={turnDeadline} turnMs={turnMs} serverNow={serverNow} widthClass="w-full" />
  );

  if (layout === "horizontal") {
    return (
      <div role="group" aria-label={label} className={`flex items-center gap-3 ${out ? "opacity-60" : ""}`}>
        <div className={`flex ${sz.acrossNameMax} flex-col items-center gap-[3px]`}>
          {who}
          {nameEl}
          <SeatTimer active={active} deadline={turnDeadline} turnMs={turnMs} serverNow={serverNow} widthClass={sz.timerW} />
        </div>
        <SeatTableCards faceUp={seatView.faceUp} holeCount={seatView.holeCount} />
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex ${sz.sideSeatW} flex-col items-center gap-[3px] [@media(max-height:600px)]:gap-0.5 ${out ? "opacity-60" : ""}`}
    >
      {who}
      {nameEl}
      <SeatTableCards faceUp={seatView.faceUp} holeCount={seatView.holeCount} compact />
      {timer}
    </div>
  );
}

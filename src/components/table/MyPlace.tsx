"use client";

import { TrickBadge } from "./TrickBadge";
import type { Card } from "@/engine/types";
import type { SeatView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { CardButton } from "./CardButton";
import { isDimmed, isSelectable, type CardRuleContext } from "./cardRules";
import { STEAL_SEAT_LABEL, StealPill } from "./moments/BurnOverlay";
import type { StealRole } from "./moments/burnMoment";
import { useCopy } from "@/lib/copy/useCleanCopy";
import { AvatarPill, jokerLabel, JokerPill, type JokerRole, NameTag, ProfileKey, SkippedPill, FeltSeatReaction, ShitheadBalloon, SeatAvatar, SeatStamp, SeatTimer, Sliver, StaticCard } from "./parts";
import { ShitheadRibbon } from "./ShitheadRibbon";
import { NominatedPointer } from "./NominatedPointer";
import { isMascot, isWinner, ordinal } from "./parts-helpers";
import { WinnerCrown } from "./WinnerCrown";
import { TaxGiveRows } from "./TaxCards";
import { useTableSizes } from "./tableSizesContext";
import type { TaxPick } from "./taxPick";
import type { CardDragApi } from "./useFeltDrag";

/** CardButton needs a card even when face-down; the face is never drawn. */
function holeCard(i: number): Card {
  return { id: `hole-${i}`, rank: "2", suit: "S" };
}

export interface MyPlaceProps {
  mySeat: SeatView;
  player: PlayerInfo | undefined;
  legal: LegalActions;
  isActive: boolean;
  isMyTurn: boolean;
  /** The action zone cue (DEV-669): the zone to glow, and whether your cards dim while you wait. */
  cueZone?: "hand" | "faceUp" | "hole" | null;
  dimCards?: boolean;
  isSwapPhase: boolean;
  selected: string[];
  swapFaceUpId: string | null;
  onToggleCard: (id: string) => void;
  onSwapSelectFaceUp: (id: string) => void;
  onBlindFlip: (holeIndex: number) => void;
  finishedOrder: string[];
  turnDeadline: number;
  turnMs: number;
  serverNow: () => number;
  reaction?: { url: string; key: number };
  announceKey?: number;
  /**
   * Stupid tax. `shithead`: you pay it (red ring, a little larger, the Shithead ribbon).
   * `winner`: your table cards become buttons for the card you give.
   */
  tax?: { role: "shithead" } | { role: "winner"; pick: TaxPick; onGive: (zone: "faceUp" | "hole", index: number) => void };
  /** Your turn (mouse on desktop, a swipe on the phone): a selectable face-up card can be dragged onto the pile. Face-down cards never drag. */
  drag?: CardDragApi;
  /** You are under an Ace nomination (nominatedSeat): a pointing hand, and "You're nominated" in place of "Your turn". */
  nominated?: boolean;
  /** Opens your profile card (your avatar and name tag); absent in practice. */
  onOpenProfile?: () => void;
  /** A skip just passed over you: a "Skipped" pill for 2 s (useSkippedBanners). */
  skipped?: boolean;
  /**
   * Your part in an open joker stand-off (jokerMarks): `receiver` gets the pointing hand and "Will
   * eat shit", `aggressor` "Aggressor" (blue). Same places as the Nominated tag, which it replaces.
   */
  joker?: JokerRole;
  /** Your part in a burn moment's turn steal (moments/burnMoment.ts): a red "Stole the turn" or a pink "Turn stolen" pill. */
  steal?: StealRole;
}

/**
 * Your character and your table cards on the bottom edge of the felt. Tap rules are
 * MyTableau's: in the swap phase a face-up card is tappable until you lock in; in play a
 * face-up card is tappable when `isSelectable` says so; a face-down slot with no face-up
 * card on it is tappable for a blind flip when `legal.canBlindFlip`, and passes its slot
 * index to `onBlindFlip`.
 *
 * Look (felt rulings, differing from MyTableau on purpose):
 * - While your hand still has cards, face-up table cards are bright and inert (no dimming),
 *   except one that `isSelectable` allows (Rule A: your whole hand is one playable rank and
 *   this card has that rank), which is a button. `isDimmed` applies only once you play
 *   from the table (hand empty).
 * - After locking the swap, the cards are plain and a "Locked ✓" stamp sits on the row.
 * - Tappable face-down cards get a gold outline (pulsing; static under reduced motion,
 *   where the felt page turns animations off) and a "Flip" chip under the row.
 * - Playing from the table (hand empty, so the hand row is gone and the felt is ~120px
 *   taller) your table cards grow from `sm` (44×62) to `md` (62×88). On desktop they start at
 *   `md` and, on a large desktop, grow to `xl` (78×110); see tableSizes.ts.
 * - Playable cards get no marker (no `isMarkedPlayable`), as in the hand row.
 */
export function MyPlace({
  mySeat,
  player,
  legal,
  isActive,
  isMyTurn,
  cueZone = null,
  dimCards = false,
  isSwapPhase,
  selected,
  swapFaceUpId,
  onToggleCard,
  onSwapSelectFaceUp,
  onBlindFlip,
  finishedOrder,
  turnDeadline,
  turnMs,
  serverNow,
  reaction,
  announceKey,
  tax,
  drag,
  nominated = false,
  onOpenProfile,
  skipped = false,
  joker,
  steal,
}: MyPlaceProps) {
  const sz = useTableSizes();
  const ctx: CardRuleContext = { legal, handEmpty: (mySeat.hand?.length ?? 0) === 0 };
  const slots = Math.max(mySeat.holeCount, mySeat.faceUp.length);
  const locked = mySeat.lockedSwap;
  const out = mySeat.out;
  const finish = finishedOrder.indexOf(mySeat.playerId);
  const active = isActive && !out;
  const showTurn = isMyTurn && !isSwapPhase && !out;
  const size = ctx.handEmpty && !isSwapPhase && !out ? sz.mineCardFromTable : sz.mineCard;
  const flippable = legal.canBlindFlip && mySeat.faceUp.length < slots;
  const { t, clean } = useCopy();
  const taxShithead = tax?.role === "shithead";
  // Last round's shithead (the mascot) and the stupid-tax shithead wear the ribbon.
  const ribbon = isMascot(player) || taxShithead;
  // Nominated replaces "Your turn" (you are the active player then, and the status line says what to answer).
  const jokerRole = out ? undefined : joker;
  const isNominated = nominated && !out && !jokerRole;
  const turnStamp = showTurn && !isNominated && !jokerRole;
  const stealRole = out ? undefined : steal;
  const label = isNominated
    ? "Your place, nominated"
    : jokerRole
      ? `Your place, ${jokerLabel(jokerRole, clean)}`
      : stealRole
        ? `Your place, ${STEAL_SEAT_LABEL[stealRole]}`
        : "Your place";

  return (
    <div role="group" aria-label={label} className={`flex items-center ${sz.tier === "landscape" ? "gap-3" : "gap-6"}`}>
      <div className="flex flex-col items-center gap-[3px]">
        <span className="relative flex items-end">
          <TrickBadge seat={mySeat} name="You" position="bottom" />
          {announceKey !== undefined && <ShitheadBalloon announceKey={announceKey} lift={ribbon ? sz.ribbonLift.mine : undefined} />}
          {/* Grows up and outward to the left, away from the deck, pile and Burned counter. */}
          {reaction && <FeltSeatReaction reaction={reaction} lean="end" lift={ribbon ? sz.ribbonLift.mine : undefined} />}
          {turnStamp && (
            <SeatStamp tone="teal" className={ribbon ? sz.turnStampRibbon : sz.turnStamp}>
              Your turn
            </SeatStamp>
          )}
          {/* Nominated, desktop: the pink tag takes the "Your turn" spot (left of the avatar). On the
              phone there is no room for it there; a "Nominated" pill sits across the avatar's lower edge. */}
          {isNominated && sz.desktop && (
            <span aria-hidden className="contents">
              <SeatStamp tone="pink" className={ribbon ? sz.turnStampRibbon : sz.turnStamp}>
                You&apos;re nominated
              </SeatStamp>
            </span>
          )}
          {/* Joker stand-off: the same two spots ("Will eat shit" red, "Aggressor" blue). On desktop the
              stamp sits level with the avatar's lower half, under the hand that comes from the upper left. */}
          {jokerRole && sz.desktop && (
            <span aria-hidden className="contents">
              <SeatStamp tone={jokerRole === "receiver" ? "red" : "blue"} className={sz.jokerStampMine}>
                {jokerRole === "receiver" ? t("joker.pill") : "Aggressor"}
              </SeatStamp>
            </span>
          )}
          {skipped ? (
            <SkippedPill />
          ) : stealRole ? (
            <StealPill role={stealRole} />
          ) : jokerRole ? (
            !sz.desktop && <JokerPill role={jokerRole} />
          ) : (
            isNominated && !sz.desktop && <AvatarPill className="bg-ft-pink">Nominated</AvatarPill>
          )}
          {isNominated && <NominatedPointer position="bottom" sizeClass={sz.pointer.mine} />}
          {/* Will eat: the hand comes from the left (tableSizes.jokerHandMine), off the table cards you may counter with. */}
          {jokerRole === "receiver" && <NominatedPointer position={sz.jokerHandMine} sizeClass={sz.pointer.mine} />}
          {finish >= 0 && <SeatStamp tone="gold" className="bottom-0 -right-5 rotate-[8deg]!">{ordinal(finish)}</SeatStamp>}
          <span className={taxShithead ? "block scale-110" : "block"} data-tax-shithead={taxShithead || undefined}>
            <ShitheadRibbon show={ribbon}>
              <span className={taxShithead ? "block rounded-full shadow-[0_0_0_4px_#e8372a]" : "block"}>
                <ProfileKey name="yourself" onOpen={onOpenProfile}>
                  <SeatAvatar value={player?.avatar} active={active} mine />
                </ProfileKey>
              </span>
              <WinnerCrown show={isWinner(finishedOrder, mySeat.playerId)} />
            </ShitheadRibbon>
          </span>
        </span>
        {/* As wide as the timer under it (the column's width), so this line can never widen the
            column and move the table cards beside it. */}
        <span className={`block ${sz.timerW}`}>
          <ProfileKey name="yourself" onOpen={onOpenProfile} className="block w-full">
            <NameTag name="You" active={active}>
              {/* Wearing the ribbon on a phone under 375px wide, "Your turn" has no room beside the avatar:
                  the (gold) name tag says it instead, in smaller text so it fits the tag. */}
              {turnStamp && ribbon ? (
                <>
                  <span className="hidden text-[10px] max-[375px]:inline">Your turn</span>
                  <span className="max-[375px]:hidden">You</span>
                </>
              ) : undefined}
            </NameTag>
          </ProfileKey>
        </span>
        <SeatTimer active={active} deadline={turnDeadline} turnMs={turnMs} serverNow={serverNow} widthClass={sz.timerW} />
      </div>

      {tax?.role === "winner" && slots > 0 && (
        <TaxGiveRows faceUp={mySeat.faceUp} holeCount={mySeat.holeCount} pick={tax.pick} onGive={tax.onGive} />
      )}

      {tax?.role !== "winner" && slots > 0 && (
        <div
          data-tip-target="myTable"
          className={`relative flex gap-2 ${cueZone === "faceUp" || cueZone === "hole" ? "ft-zone-brackets" : ""} ${dimCards ? "ft-zone-dim" : ""}`}
        >
          {isSwapPhase && locked && (
            <SeatStamp tone="teal" className="-right-3 -top-3 rotate-[8deg]!">
              Locked ✓
            </SeatStamp>
          )}
          {flippable && (
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-1.5 left-1/2 z-[3] -translate-x-1/2 rounded-full border-2 border-ft-ink bg-ft-gold px-2 text-[11px] font-extrabold uppercase leading-[16px] tracking-[0.06em] text-ft-ink shadow-[2px_2px_0_#1a1340]"
            >
              Flip
            </span>
          )}
          {Array.from({ length: slots }, (_, i) => {
            const card = mySeat.faceUp[i] ?? null;
            const hole = i < mySeat.holeCount;

            let content: React.ReactNode;
            if (card) {
              if (isSwapPhase) {
                content = locked ? (
                  <StaticCard card={card} size={size} />
                ) : (
                  <CardButton
                    card={card}
                    size={size}
                    state={swapFaceUpId === card.id ? "swap" : "idle"}
                    onClick={() => onSwapSelectFaceUp(card.id)}
                  />
                );
              } else if (isSelectable(card.id, "faceUp", ctx)) {
                // Also while the hand still has cards: the engine's Rule A makes same-rank
                // face-up cards co-playable when the whole hand is that one playable rank.
                content = (
                  <CardButton
                    card={card}
                    size={size}
                    state={
                      selected.includes(card.id)
                        ? "selected"
                        : ctx.handEmpty && isDimmed(card.id, "faceUp", ctx)
                          ? "dimmed"
                          : "idle"
                    }
                    onClick={() => onToggleCard(card.id)}
                    onPointerDown={drag ? (e) => drag.onPress(e, card.id) : undefined}
                    dragging={drag ? drag.ids.has(card.id) : false}
                    touchNone={drag !== undefined}
                  />
                );
              } else {
                // Not selectable: bright and inert while the hand has cards; dimmed only
                // once you play from the table.
                content = (
                  <StaticCard card={card} size={size} dimmed={ctx.handEmpty && isDimmed(card.id, "faceUp", ctx)} />
                );
              }
            } else if (legal.canBlindFlip) {
              content = (
                <>
                  <CardButton
                    card={holeCard(i)}
                    size={size}
                    faceDown
                    label={`Face-down card ${i + 1}`}
                    onClick={() => onBlindFlip(i)}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -inset-[3px] rounded-[12px] border-[3px] border-ft-gold motion-safe:animate-pulse"
                  />
                </>
              );
            } else {
              content = <StaticCard card={null} size={size} faceDown />;
            }

            return (
              <span key={card?.id ?? `hole-${i}`} className="relative block pb-2">
                {card && hole && <Sliver size={size} />}
                <span className="relative z-[1] block">{content}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

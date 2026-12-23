"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { LegalActions } from "@/engine/legal";
import { CardButton } from "./CardButton";
import { isDimmed, isSelectable, type CardRuleContext } from "./cardRules";
import { cardDisplay } from "./cardDisplay";
import { stackPicked, type HandStack } from "./handGroups";
import { hiddenRight, type HandLayout } from "./handLayout";
import { NewDot, PickUpBurst, StackBadge, StaticCard } from "./parts";
import { nudgeTarget, wheelDelta } from "./handScroll";
import { useTableSizes } from "./tableSizesContext";
import type { CardDragApi } from "./useFeltDrag";

const noop = () => {};

/**
 * What a tap on a hand card means right now.
 * - `play`: your turn; tappable when `isSelectable`, unplayable cards darkened per `isDimmed`.
 * - `swap`: swap phase, not locked; taps pick the card to swap (teal).
 * - `give`: stupid tax, you collect it; taps pick the card you give back (teal, as in the swap phase).
 * - `inert`: out of turn, interrupts, or swap locked; cards look normal and taps do nothing.
 */
export type HandMode = "play" | "swap" | "give" | "inert";

/**
 * Your hand as one row pinned to the bottom (spec 6.1). Up to 7 cards overlap evenly; from
 * 8 the row scrolls sideways natively (no pointer handlers: the browser cancels the click
 * when a finger scrolls). Later cards sit on top, so each card's tappable part is its left
 * strip of width `layout.step`, where the rank is. The selected card lifts but keeps its
 * stacking order so it never hides its right neighbour's rank. The scroller's top padding
 * (20px) is the headroom for the lifted card and its ring.
 *
 * Scrolling re-renders only `RowChrome` (badge, "n more" chip, fades, indicator), which owns
 * the scroll state; the card list never sees `scrollLeft`.
 *
 * Desktop (tableSizes.ts): wider cards, and the scroller sits between two 54px gutters. A sliding
 * row shows the "Earlier cards" and "Later cards" buttons in them (44px; each hides at its end and
 * scrolls about three cards) and answers the mouse wheel while the pointer is over it. The
 * gutters are always there, so the measured row width (and with it `scrolls`) never depends on them.
 */
export function HandRow({
  stacks,
  cardCount,
  grouped,
  layout,
  rowWidth,
  rowRef,
  mode,
  legal,
  selected,
  swapHandId,
  giveHandId = null,
  onToggleCard,
  onTapStack,
  onSwapSelectHand,
  onGiveHand = noop,
  arrived,
  burst,
  burstOffset = 0,
  drag,
}: {
  /** Hand in display order (already sorted): one stack per card, or per rank when grouped. */
  stacks: HandStack[];
  /** Cards in the hand (the badge and the group label count cards, not stacks). */
  cardCount: number;
  /** True when the stacks are rank groups: a tap picks the whole stack. */
  grouped: boolean;
  /** From `handLayout` with the measured row width. */
  layout: HandLayout;
  /** Measured content width of the scroller (padding excluded); 0 until measured. */
  rowWidth: number;
  /** Callback ref for the scroller; the stage measures its content width. */
  rowRef: (el: HTMLDivElement | null) => void;
  mode: HandMode;
  legal: LegalActions;
  /** Ids drawn as selected (the stage passes only cards selectable now). */
  selected: string[];
  swapHandId: string | null;
  /** Stupid tax (`give` mode): the hand card picked to give back. */
  giveHandId?: string | null;
  onToggleCard: (id: string) => void;
  /** Grouped play-mode tap on a stack. */
  onTapStack: (stack: HandStack) => void;
  onSwapSelectHand: (id: string) => void;
  /** Stupid tax (`give` mode): a tap on a hand card. */
  onGiveHand?: (id: string) => void;
  /** Ids that arrived in my last pick-up (marked with a dot until my next action). */
  arrived: ReadonlySet<string>;
  /** The "+N" burst of my last pick-up (`token` remounts it; `hold` keeps it visible). */
  burst: { n: number; token: number; hold?: boolean } | null;
  /** Gap left of the cards when a short row is centred, so the burst sits at the cards' left edge. */
  burstOffset?: number;
  /** Your turn: cards can be dragged onto the pile (a mouse on desktop, a swipe up on the phone; play mode only). */
  drag?: CardDragApi;
}) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      setScroller(el);
      rowRef(el);
    },
    [rowRef],
  );
  const count = cardCount;
  const sz = useTableSizes();
  // Desktop: the scroller sits between two button gutters (tableSizes.ts, the one source of their
  // width), so no card is ever under a button. The buttons show only while the row slides.
  const slides = layout.scrolls && sz.hand.gutter.px > 0;

  // The mouse wheel scrolls the sliding row sideways while the pointer is over it. preventDefault
  // needs a non-passive listener; the effect only adds and removes it. Only when the row actually
  // moves is the wheel taken, so nothing else is blocked (the stage itself does not scroll).
  const wheelOn = slides && scroller !== null;
  useEffect(() => {
    if (!wheelOn || !scroller) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch / zoom gestures
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scroller.clientWidth : 1;
      const d = wheelDelta(e) * unit;
      if (d === 0) return;
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const before = scroller.scrollLeft;
      scroller.scrollLeft = Math.max(0, Math.min(max, before + d));
      if (scroller.scrollLeft !== before) e.preventDefault();
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [wheelOn, scroller]);

  return (
    // `isolate` keeps the cards' and chips' z-indexes inside the row, below the sheets.
    <div className="relative isolate shrink-0">
      <div
        ref={setRef}
        role="group"
        tabIndex={sz.desktop ? -1 : undefined}
        aria-label={`Your hand, ${count} card${count === 1 ? "" : "s"}`}
        className={`outline-none ft-no-scrollbar touch-pan-x overflow-x-auto overflow-y-hidden overscroll-x-contain px-2.5 ${sz.hand.gutter.margin} pb-2 pt-5`}
      >
        <HandCards
          stacks={stacks}
          grouped={grouped}
          step={layout.step}
          contentWidth={layout.contentWidth}
          mode={mode}
          legal={legal}
          selected={selected}
          swapHandId={swapHandId}
          giveHandId={giveHandId}
          onToggleCard={onToggleCard}
          onTapStack={onTapStack}
          onSwapSelectHand={onSwapSelectHand}
          onGiveHand={onGiveHand}
          arrived={arrived}
          drag={drag}
        />
      </div>

      {/* By the count badge when the row scrolls; at the row's left end otherwise (same spot). */}
      {burst && <PickUpBurst key={burst.token} n={burst.n} hold={burst.hold} offset={burstOffset + sz.hand.gutter.px} />}

      {layout.scrolls && scroller && (
        <RowChrome scroller={scroller} count={count} stackCount={stacks.length} layout={layout} rowWidth={rowWidth} />
      )}
    </div>
  );
}

const HandCards = memo(function HandCards({
  stacks,
  grouped,
  step,
  contentWidth,
  mode,
  legal,
  selected,
  swapHandId,
  giveHandId,
  onToggleCard,
  onTapStack,
  onSwapSelectHand,
  onGiveHand,
  arrived,
  drag,
}: {
  stacks: HandStack[];
  grouped: boolean;
  step: number;
  contentWidth: number;
  mode: HandMode;
  legal: LegalActions;
  selected: string[];
  swapHandId: string | null;
  giveHandId: string | null;
  onToggleCard: (id: string) => void;
  onTapStack: (stack: HandStack) => void;
  onSwapSelectHand: (id: string) => void;
  onGiveHand: (id: string) => void;
  arrived: ReadonlySet<string>;
  drag: CardDragApi | undefined;
}) {
  const ctx: CardRuleContext = { legal, handEmpty: false };
  const { hand: hs } = useTableSizes();
  return (
    <div className={`relative mx-auto ${hs.cardHClass}`} style={{ width: contentWidth }}>
      {stacks.map((stack, i) => {
        // All cards of a rank share selectable and dimmed (both depend on the rank only), so the first card speaks for the stack.
        // A partly picked stack shows its first picked card, so the card on top matches the Play label.
        const pickedNow = stackPicked(stack, selected);
        const card = (pickedNow.length > 0 && pickedNow.length < stack.cards.length
          ? stack.cards.find((c) => c.id === pickedNow[0])
          : undefined) ?? stack.cards[0];
        const size = stack.cards.length;
        const picked = pickedNow.length;
        const isSel = picked > 0;
        // Grouped stacks of 2+ show a count; a partly picked one shows how many are picked ("2/4").
        const isNew = stack.cards.some((c) => arrived.has(c.id));
        const badge = (
          <>
            {size > 1 && <StackBadge text={picked > 0 && picked < size ? `${picked}/${size}` : `×${size}`} />}
            {isNew && <NewDot left={Math.min(step, hs.cardW) - 13} />}
          </>
        );
        const rank = cardDisplay(card).rank;
        const newNote = isNew ? ", new" : "";
        const label =
          size > 1
            ? `${rank}, ${size} cards${picked > 0 && picked < size ? `, ${picked} of ${size} selected` : ""}${newNote}`
            : isNew
              ? `${cardDisplay(card).label}${newNote}`
              : undefined;
        let node: React.ReactNode;
        if (mode === "swap") {
          const swapPicked = stack.cards.some((c) => c.id === swapHandId);
          node = (
            <CardButton
              card={card}
              size={hs.size}
              state={swapPicked ? "swap" : "idle"}
              label={label}
              badge={badge}
              onClick={() => onSwapSelectHand(card.id)}
            />
          );
        } else if (mode === "give") {
          node = (
            <CardButton
              card={card}
              size={hs.size}
              state={card.id === giveHandId ? "swap" : "idle"}
              label={label}
              badge={badge}
              onClick={() => onGiveHand(card.id)}
            />
          );
        } else if (mode === "play" && isSelectable(card.id, "hand", ctx)) {
          node = (
            <CardButton
              card={card}
              size={hs.size}
              state={isSel ? "selected" : isDimmed(card.id, "hand", ctx) ? "dimmed" : "idle"}
              label={label}
              badge={badge}
              onClick={() => (grouped ? onTapStack(stack) : onToggleCard(card.id))}
              onPointerDown={drag ? (e) => drag.onPress(e, card.id, stack.cards.map((c) => c.id)) : undefined}
              dragging={drag ? stack.cards.some((c) => drag.ids.has(c.id)) : false}
            />
          );
        } else {
          node = (
            <StaticCard
              card={card}
              size={hs.size}
              label={label}
              badge={badge}
              dimmed={mode === "play" && isDimmed(card.id, "hand", ctx)}
            />
          );
        }
        return (
          <div key={stack.key} className="absolute bottom-0" style={{ left: i * step, zIndex: i + 1 }}>
            {node}
          </div>
        );
      })}
    </div>
  );
});

/**
 * The pinned pieces of a scrolling row. Owns the scroll position: listens to the scroller
 * (passive), reads `scrollLeft` and `scrollWidth - clientWidth` from the element once per
 * animation frame, and cancels a pending frame on unmount. "At the end" allows 1px, so the
 * right fade clears at the true end in Safari (fractional scroll positions) too.
 * On desktop the buttons sit in the gutters beside the scroller (the fades and the indicator
 * line up with it too); the phone has none (gutter px 0).
 */
function RowChrome({
  scroller,
  count,
  stackCount,
  layout,
  rowWidth,
}: {
  scroller: HTMLDivElement;
  /** Cards in the hand (what the badge shows). */
  count: number;
  /** Items in the row (cards, or stacks when grouped); what "n more" counts. */
  stackCount: number;
  layout: HandLayout;
  rowWidth: number;
}) {
  const { hand: hs } = useTableSizes();
  const gutter = hs.gutter;
  const [pos, setPos] = useState({ left: 0, max: Math.max(0, layout.contentWidth - rowWidth) });
  const frame = useRef<number | null>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // The side of a button that was just pressed (-1 earlier, 1 later); null once focus went elsewhere.
  const pressed = useRef<-1 | 1 | null>(null);

  useEffect(() => {
    const read = () => {
      if (frame.current !== null) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setPos({ left: scroller.scrollLeft, max: Math.max(0, scroller.scrollWidth - scroller.clientWidth) });
      });
    };
    scroller.addEventListener("scroll", read, { passive: true });
    // Re-read after layout changes (more cards, new width): scheduled, not set in the effect body.
    read();
    return () => {
      scroller.removeEventListener("scroll", read);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [scroller, layout.contentWidth, rowWidth]);

  const { left, max } = pos;
  const { step, contentWidth } = layout;
  const measured = rowWidth > 0;
  // The cards start after 10px of scroller padding, so in card coordinates the visible
  // window ends at scrollLeft + rowWidth + 10 (the right padding is visible too).
  const atStart = left <= 1;
  const atEnd = left >= max - 1;
  const more = measured && !atEnd
    ? hiddenRight({ count: stackCount, step, cardWidth: hs.cardW, rowWidth: rowWidth + 10, scrollLeft: left })
    : 0;
  // Indicator track spans the row minus 12px each side (outer width rowWidth + 20).
  const track = rowWidth - 4;
  const thumbWidth = measured ? Math.max(24, (rowWidth / contentWidth) * track) : 0;
  const thumbLeft = max > 0 ? (Math.min(left, max) / max) * (track - thumbWidth) : 0;

  // A button you pressed disappears when the row reaches its end. Only then, and only if focus
  // fell to the page (nothing else holds it), focus goes to the other button, or to the hand.
  useEffect(() => {
    const side = pressed.current;
    if (side === null) return;
    const gone = side === 1 ? atEnd : atStart;
    if (!gone) return;
    pressed.current = null;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const other = side === 1 ? prevRef.current : nextRef.current;
    (other ?? scroller).focus({ preventScroll: true });
  }, [atStart, atEnd, scroller]);

  function nudge(direction: -1 | 1) {
    pressed.current = direction;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({
      left: nudgeTarget({
        scrollLeft: scroller.scrollLeft,
        step,
        maxScroll: Math.max(0, scroller.scrollWidth - scroller.clientWidth),
        direction,
      }),
      behavior: reduce ? "auto" : "smooth",
    });
  }
  // Focus moving to something else (a click elsewhere, Tab) ends the hand-off; a button that is
  // simply removed does not count (it is no longer in the page).
  const leave = (e: React.FocusEvent<HTMLButtonElement>) => {
    if (e.currentTarget.isConnected) pressed.current = null;
  };

  return (
    <>
      {/* Soft fades over the cut-off edges (cards area only, never the headroom). */}
      {!atStart && (
        <span
          aria-hidden
          data-fade="left"
          className={`pointer-events-none absolute bottom-2 ${gutter.fadeL} z-[60] ${hs.cardHClass} w-6 bg-gradient-to-r from-[var(--hand-fade,#24104a)] to-transparent`}
        />
      )}
      {!atEnd && (
        <span
          aria-hidden
          data-fade="right"
          className={`pointer-events-none absolute bottom-2 ${gutter.fadeR} z-[60] ${hs.cardHClass} w-6 bg-gradient-to-l from-[var(--hand-fade,#24104a)] to-transparent`}
        />
      )}
      {/* Count badge pinned left, low on the card so the rank above stays readable. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-3.5 left-1.5 z-[70] grid ${hs.badge} place-items-center rounded-full border-[2.5px] border-ft-ink bg-ft-gold font-ft-display leading-none text-ft-ink shadow-[2px_2px_0_#1a1340]`}
      >
        {count}
      </span>
      {more > 0 && (
        <span
          aria-hidden
          data-more
          className={`pointer-events-none absolute bottom-[18px] ${gutter.moreRight} z-[75] whitespace-nowrap rounded-full border-2 border-ft-cream bg-ft-ink px-2 ${hs.more} font-extrabold text-ft-cream`}
        >
          {more} more →
        </span>
      )}
      {/* Desktop: previous / next in the gutters, 44px, each hidden at its own end. */}
      {gutter.px > 0 && !atStart && (
        <NudgeButton ref={prevRef} label="Earlier cards" side="left" onClick={() => nudge(-1)} onBlur={leave} />
      )}
      {gutter.px > 0 && !atEnd && (
        <NudgeButton ref={nextRef} label="Later cards" side="right" onClick={() => nudge(1)} onBlur={leave} />
      )}
      {/* Thin scroll indicator under the row. */}
      <span aria-hidden className={`pointer-events-none absolute bottom-0.5 ${gutter.track} h-[3px] rounded-full bg-white/15`}>
        <span className="absolute inset-y-0 rounded-full bg-ft-gold" style={{ width: thumbWidth, left: thumbLeft }} />
      </span>
    </>
  );
}

function NudgeButton({
  label,
  side,
  onClick,
  onBlur,
  ref,
}: {
  label: string;
  side: "left" | "right";
  onClick: () => void;
  onBlur: React.FocusEventHandler<HTMLButtonElement>;
  ref: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={onClick}
      onBlur={onBlur}
      className={`ft-press ft-press-sm absolute bottom-14 z-[80] grid size-11 cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream text-ft-ink ${side === "left" ? "left-1.5" : "right-1.5"}`}
    >
      <svg aria-hidden viewBox="0 0 24 24" width="20" height="20" className={side === "left" ? "" : "-scale-x-100"}>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

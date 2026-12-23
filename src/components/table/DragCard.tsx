"use client";

import type { Card } from "@/engine/types";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { faceString } from "./parts-helpers";
import { useTableSizes } from "./tableSizesContext";

/**
 * The card that follows the pointer during a drag on the desktop table: the top card (held by its bottom edge, so it stays above the pointer and never covers the "Drop here" pill below the pile), or a small
 * stack with a count badge for several. It is placed by `setEl` (the drag hook moves it with direct
 * style updates), never by React state, so a pointer move re-renders nothing. It does not animate:
 * on a cancel it simply disappears, with or without reduced motion.
 */
export function DragCard({ cards, setEl }: { cards: Card[]; setEl: (el: HTMLElement | null) => void }) {
  const { hand } = useTableSizes();
  const top = cards[cards.length - 1];
  if (!top) return null;
  const behind = Math.min(2, cards.length - 1);
  return (
    <div ref={setEl} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[200] select-none will-change-transform">
      <div className={`relative -translate-x-1/2 -translate-y-full -rotate-3 ${hand.cardHClass}`} data-drag-card>
        {Array.from({ length: behind }, (_, i) => (
          <span key={i} className="absolute" style={{ left: -(behind - i) * 5, top: -(behind - i) * 5 }}>
            <PlayingCard card={faceString(cards[i])} size={hand.size} back="red" decorative />
          </span>
        ))}
        <span className="relative block shadow-[0_10px_0_rgba(13,6,36,0.35)]">
          <PlayingCard card={faceString(top)} size={hand.size} back="red" decorative />
        </span>
        {cards.length > 1 && (
          <span className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold font-ft-display text-[15px] leading-none text-ft-ink shadow-[2px_2px_0_#1a1340]">
            {cards.length}
          </span>
        )}
      </div>
    </div>
  );
}

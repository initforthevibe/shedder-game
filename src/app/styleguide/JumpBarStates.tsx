"use client";

import { useEffect, useState } from "react";
import type { Card, Rank } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";
import { HandRow } from "@/components/table/HandRow";
import { tableSizes } from "@/components/table/tableSizes";
import { JumpBar } from "@/components/table/JumpBar";
import { jumpTargets } from "@/components/table/handGroups";
import { handLayout } from "@/components/table/handLayout";

/**
 * Two rows as the phone table draws them. First a 16-card hand with the jump bar above it (14
 * ranks, joker included; tap a chip and the row scrolls). Then a hand after a pick-up of 8:
 * the eight new cards carry a gold dot and the "+8" burst is held visible.
 */
const RANKS: Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS: Card["suit"][] = ["S", "H", "D", "C"];
const mk = (id: string, rank: Rank, suit: Card["suit"]): Card => ({ id: `jb-${id}`, rank, suit });
// 16 cards, 14 ranks: one of each rank, a second 5 and 9, plus a joker.
const LONG: Card[] = [
  ...RANKS.map((r, i) => mk(`${r}`, r, SUITS[i % 4])),
  mk("5x", "5", "H"),
  mk("9x", "9", "C"),
  mk("jk", "JOKER", "X"),
];
const SORTED = [...LONG].sort((a, b) => RANKS.indexOf(a.rank as Rank) - RANKS.indexOf(b.rank as Rank));
const AFTER_PICKUP: Card[] = [
  mk("o1", "4", "S"), mk("o2", "K", "H"), mk("o3", "9", "D"),
  mk("n1", "2", "S"), mk("n2", "3", "H"), mk("n3", "7", "D"), mk("n4", "7", "C"),
  mk("n5", "J", "S"), mk("n6", "Q", "H"), mk("n7", "A", "D"), mk("n8", "10", "C"),
];
const NEW_IDS: ReadonlySet<string> = new Set(AFTER_PICKUP.filter((c) => c.id.startsWith("jb-n")).map((c) => c.id));
const NONE: ReadonlySet<string> = new Set();
const LEGAL: LegalActions = {
  playableCardIds: [...LONG, ...AFTER_PICKUP].map((x) => x.id), canPickUp: true, canBlindFlip: false, canSwap: false,
  canLockSwap: false, nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [],
  counterEightCardIds: [], allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};
const noop = () => {};

/** The 16-card sorted hand and its legal actions, for the desktop states. */
export const SAMPLE_LONG_HAND = SORTED;
export const SAMPLE_LEGAL = LEGAL;

function Row({ cards, arrived, burst, bar }: { cards: Card[]; arrived: ReadonlySet<string>; burst: { n: number; token: number; hold: boolean } | null; bar: boolean }) {
  const [rowEl, setRowEl] = useState<HTMLDivElement | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  useEffect(() => {
    if (!rowEl) return;
    const ro = new ResizeObserver((entries) => setRowWidth(Math.round(entries[0]?.contentRect.width ?? 0)));
    ro.observe(rowEl);
    return () => ro.disconnect();
  }, [rowEl]);
  const stacks = cards.map((c) => ({ key: c.id, rank: c.rank, cards: [c] }));
  const layout = handLayout({ count: stacks.length, rowWidth, cardWidth: tableSizes("phone").hand.cardW });
  return (
    <div className="border-y-2 border-dashed border-white/15 bg-ft-felt">
      {bar && <JumpBar targets={jumpTargets(cards)} step={layout.step} scroller={rowEl} />}
      <HandRow
        stacks={stacks}
        cardCount={cards.length}
        grouped={false}
        layout={layout}
        rowWidth={rowWidth}
        rowRef={setRowEl}
        mode="play"
        legal={LEGAL}
        selected={[]}
        swapHandId={null}
        onToggleCard={noop}
        onTapStack={noop}
        onSwapSelectHand={noop}
        arrived={arrived}
        burst={burst}
      />
    </div>
  );
}

export function JumpBarStates() {
  return (
    <div className="-mx-4 flex flex-col gap-4" data-testid="jump-bar-states">
      <div>
        <p className="mb-1 px-4 font-ft-body text-[14px] text-ft-text">16 cards: the jump bar scrolls the row to a rank</p>
        <Row cards={SORTED} arrived={NONE} burst={null} bar />
      </div>
      <div>
        <p className="mb-1 px-4 font-ft-body text-[14px] text-ft-text">After a pick-up of 8: gold dots on the new cards, the +8 burst held</p>
        <Row cards={AFTER_PICKUP} arrived={NEW_IDS} burst={{ n: 8, token: 1, hold: true }} bar={false} />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Card } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";
import { HandRow } from "@/components/table/HandRow";
import { tableSizes } from "@/components/table/tableSizes";
import { StackChooser } from "@/components/table/StackChooser";
import { groupHand } from "@/components/table/handGroups";
import { handLayout } from "@/components/table/handLayout";

/**
 * A grouped hand row as the phone table draws it: a stack of 3 sevens, a partly picked stack
 * of 4 fives (2 picked), a single king, a dimmed stack of 3s (not playable now) and a joker
 * (never grouped). Below it, the stack chooser for the partly picked stack.
 */
const c = (id: string, rank: Card["rank"], suit: Card["suit"]): Card => ({ id: `gh-${id}`, rank, suit });
const HAND: Card[] = [
  c("3a", "3", "S"), c("3b", "3", "H"),
  c("5a", "5", "S"), c("5b", "5", "H"), c("5c", "5", "D"), c("5d", "5", "C"),
  c("7a", "7", "S"), c("7b", "7", "H"), c("7c", "7", "D"),
  c("ka", "K", "C"),
  c("jk", "JOKER", "X"),
];
const PLAYABLE = HAND.filter((x) => x.rank !== "3").map((x) => x.id);
const LEGAL: LegalActions = {
  playableCardIds: PLAYABLE, canPickUp: true, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};
const PICKED = ["gh-5a", "gh-5b"];
const noop = () => {};
const NONE: ReadonlySet<string> = new Set();

export function GroupedHandStates() {
  const [rowEl, setRowEl] = useState<HTMLDivElement | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  useEffect(() => {
    if (!rowEl) return;
    const ro = new ResizeObserver((entries) => setRowWidth(Math.round(entries[0]?.contentRect.width ?? 0)));
    ro.observe(rowEl);
    return () => ro.disconnect();
  }, [rowEl]);

  const stacks = groupHand(HAND);
  const layout = handLayout({ count: stacks.length, rowWidth, cardWidth: tableSizes("phone").hand.cardW });
  const fives = stacks.find((s) => s.key === "5")!;

  return (
    <div className="-mx-4 flex flex-col gap-4" data-testid="grouped-hand-states">
      <div>
        <p className="mb-1 px-4 font-ft-body text-[14px] text-ft-text">
          Grouped row: 7 ×3, 5 with 2 of 4 picked (lifted), K, dimmed 3 ×2, joker
        </p>
        <div className="border-y-2 border-dashed border-white/15 bg-ft-felt">
          <HandRow
            stacks={stacks}
            cardCount={HAND.length}
            grouped
            layout={layout}
            rowWidth={rowWidth}
            rowRef={setRowEl}
            mode="play"
            legal={LEGAL}
            selected={PICKED}
            swapHandId={null}
            onToggleCard={noop}
            onTapStack={noop}
            onSwapSelectHand={noop}
            arrived={NONE}
            burst={null}
          />
        </div>
      </div>
      <div>
        <p className="mb-1 px-4 font-ft-body text-[14px] text-ft-text">Stack chooser (2 of the four 5s)</p>
        <div className="flex justify-center border-y-2 border-dashed border-white/15 bg-ft-felt py-3">
          <StackChooser stack={fives} picked={PICKED.length} onPick={noop} />
        </div>
      </div>
    </div>
  );
}

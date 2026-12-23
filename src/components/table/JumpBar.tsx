"use client";

import type { Rank } from "@/engine/types";
import { jumpScrollLeft } from "./handGroups";
import { useTableSizes } from "./tableSizesContext";

/** Room left of the target card so the left fade (24px wide) does not cover its rank. */
const FADE_LEAD = 16;
const SPOKEN: Partial<Record<Rank, string>> = { J: "Jacks", Q: "Queens", K: "Kings", A: "Aces", JOKER: "Jokers" };

/**
 * "Jump to rank": one chip per rank held, in display order, over a long hand (16+ cards, Group
 * off). A tap scrolls the hand row so that rank's first card is at the left edge (smooth, or
 * instant under reduced motion). The bar is its own 28px band between the action bar and the
 * hand row, so it covers no card, no lifted card and not the status line. Chips share the row's
 * width, so 14 ranks fit at 320px (about 21px each, a little under the usual 24px hit area).
 * The visible chip is 22px tall; its hit area fills the 28px band.
 */
export function JumpBar({
  targets,
  step,
  scroller,
  lead = FADE_LEAD,
}: {
  targets: { rank: Rank; index: number }[];
  /** Distance between card left edges in the row (from `handLayout`). */
  step: number;
  scroller: HTMLDivElement | null;
  /** Room left of the target card (the left fade on the phone; 0 on desktop, where the end gutter is that room). */
  lead?: number;
}) {
  const { jump: sz } = useTableSizes();
  function jump(index: number) {
    if (!scroller) return;
    const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ left: jumpScrollLeft(index, step, max, lead), behavior: reduce ? "auto" : "smooth" });
  }
  return (
    <div
      role="group"
      aria-label="Jump to rank"
      className={`flex ${sz.h} shrink-0 items-center gap-px px-1.5`}
    >
      {targets.map(({ rank, index }) => (
        <button
          key={rank}
          type="button"
          aria-label={SPOKEN[rank] ?? `${rank}s`}
          onClick={() => jump(index)}
          className="ft-press-host relative flex h-full min-w-0 flex-1 cursor-pointer items-center justify-center bg-transparent p-0"
        >
          <span
            aria-hidden
            className={`ft-press-face ft-press-sm flex ${sz.chip} w-full items-center justify-center rounded-md border-[3px] border-ft-ink bg-ft-cream font-extrabold leading-none text-ft-ink`}
          >
            {rank === "JOKER" ? "★" : rank}
          </span>
        </button>
      ))}
    </div>
  );
}

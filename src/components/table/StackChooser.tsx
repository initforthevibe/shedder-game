"use client";

import { chooserOptions, type HandStack } from "./handGroups";
import { useTableSizes } from "./tableSizesContext";

/**
 * "How many of this rank": a small segmented control (1 · 2 · all) for the stack the player
 * has picked. Drawn over the status line (see `StatusStrip.overlay`), so it takes no height.
 * Each phone button is 26px tall (plus the slab's 3px borders = 32px, the status strip's height) with an
 * invisible hit area 18px taller, reaching up into the felt (26px + 18px = 44px; the action buttons sit directly below, so it never reaches down). The wrapper
 * does not clip (the end buttons round themselves), or the extension would be cut off.
 */
export function StackChooser({
  stack,
  picked,
  onPick,
}: {
  stack: HandStack;
  /** How many cards of the stack are selected now. */
  picked: number;
  onPick: (count: number) => void;
}) {
  const size = stack.cards.length;
  const { action } = useTableSizes();
  return (
    <div
      role="group"
      aria-label="How many to play"
      className="ft-slab ft-press-sm pointer-events-auto flex items-center rounded-full border-[3px] border-ft-ink bg-ft-cream"
    >
      {chooserOptions(size).map(({ count, label }, i, all) => {
        const on = count === picked;
        return (
          <button
            key={count}
            type="button"
            aria-pressed={on}
            aria-label={label === "all" ? `All ${size}` : `${count} of ${size}`}
            onClick={() => onPick(count)}
            className={[
              `ft-press-seg relative ${action.chooserBtn} cursor-pointer whitespace-nowrap px-3 font-extrabold leading-none text-ft-ink outline-none`,
              `before:absolute before:inset-x-0 ${action.chooserReach} before:bottom-0 before:content-['']`,
              "focus-visible:z-[1] focus-visible:shadow-[inset_0_0_0_3px_#1a1340]!",
              i > 0 ? "border-l-2 border-ft-ink" : "rounded-l-full",
              i === all.length - 1 ? "rounded-r-full" : "",
              on ? "bg-ft-gold" : "bg-ft-cream",
            ].join(" ")}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

"use client";

import { letterSlots, lettersLabel } from "@/lib/game/series";
import { useCopy } from "@/lib/copy/useCleanCopy";

/**
 * A player's SHIT series letters: four small sticker tiles, the earned ones lit (gold on ink for
 * the felt, `tone="card"` for the cream cards). `fresh` marks the letter earned this very game
 * (it is the last lit one) with a red tile. Decoration plus a screen-reader label.
 */
export function SeriesLetters({
  count,
  fresh = false,
  size = "sm",
  tone = "felt",
}: {
  count: number;
  /** The last lit letter was earned in the game that just ended. */
  fresh?: boolean;
  size?: "sm" | "md";
  tone?: "felt" | "card";
}) {
  const { t } = useCopy();
  const word = t("series.word");
  const slots = letterSlots(count, word);
  const lastLit = slots.filter((s) => s.lit).length - 1;
  const box = size === "md" ? "size-8 text-[20px]" : "size-6 text-[15px]";
  return (
    <span role="img" aria-label={lettersLabel(count, word)} className="inline-flex gap-1">
      {slots.map((s, i) => {
        const tile = !s.lit
          ? tone === "card"
            ? "border-ft-ink/30 bg-transparent text-ft-ink/30"
            : "border-ft-ink/60 bg-ft-hero/50 text-white/35"
          : fresh && i === lastLit
            ? "border-ft-ink bg-ft-red text-white shadow-[1px_2px_0_#1a1340]"
            : "border-ft-ink bg-ft-gold text-ft-ink shadow-[1px_2px_0_#1a1340]";
        return (
          <span
            key={i}
            aria-hidden
            className={`grid place-items-center rounded-md border-2 font-ft-display leading-none ${box} ${tile}`}
          >
            {s.letter}
          </span>
        );
      })}
    </span>
  );
}

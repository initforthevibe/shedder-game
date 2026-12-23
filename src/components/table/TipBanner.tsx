"use client";

import { useLayoutEffect, useState } from "react";
import type { Tip } from "@/lib/game/tips/catalogue";
import { bannerSpot, type BannerSpot } from "./lane/laneSpot";
import { measureLane } from "./lane/measureLane";

const CHIP_TONE = { gold: "bg-ft-gold text-ft-ink", red: "bg-ft-red text-white", teal: "bg-ft-teal text-ft-ink" } as const;

/**
 * A card tip as a compact banner in the message lane: centred over the deck and the pile, a gap
 * above them, a badge with the rank, a one-line title and short sub line, one dismiss key (it
 * counts as "Got it" for this card), and a small tail pointing at the pile card. Smaller than the
 * balloon (about half its area) and clear of the player across the table. On a short band
 * (small phones) it goes compact: a thin strip without the sub line. Hidden until measured, and
 * without piles on screen it shows nothing. `inline` renders it in place (the style guide).
 */
export function TipBanner({
  tip,
  onGotIt,
  inline = false,
  compact: forceCompact,
}: {
  tip: Tip;
  onGotIt: () => void;
  inline?: boolean;
  compact?: boolean;
}) {
  const [spot, setSpot] = useState<BannerSpot | null>(null);

  useLayoutEffect(() => {
    if (inline) return;
    const measure = () => {
      const b = measureLane(document.querySelector("[data-lane-anchor]"));
      setSpot(b ? bannerSpot({ ...b, viewportH: window.innerHeight }) : null);
    };
    measure();
    window.addEventListener("resize", measure);
    const anchor = document.querySelector("[data-lane-anchor]");
    const ro = anchor ? new ResizeObserver(measure) : null;
    if (anchor && ro) ro.observe(anchor);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [tip.id, inline]);

  if (!inline && !spot) return null;
  const compact = inline ? forceCompact === true : spot!.compact;
  const style: React.CSSProperties = inline
    ? { width: compact ? 232 : 272 }
    : { left: spot!.left, width: spot!.width, bottom: spot!.bottom };
  const tone = tip.chip ? CHIP_TONE[tip.chip.tone] : CHIP_TONE.gold;

  return (
    <div
      data-testid="tip-banner"
      style={style}
      className={`${inline ? "relative mx-auto" : "fixed z-[45]"} ft-popup-in flex items-center gap-2 rounded-[14px] border-[3px] border-ft-ink bg-ft-cream text-ft-ink shadow-[2px_3px_0_#0d0624] ${
        compact ? "min-h-7 py-0.5 pl-1.5 pr-0.5" : "min-h-[50px] py-1.5 pl-2 pr-1"
      }`}
    >
      {tip.chip && (
        <span
          aria-hidden
          className={`grid flex-none -rotate-[4deg] place-items-center rounded-[9px] border-[2.5px] border-ft-ink font-ft-display leading-none ${tone} ${
            compact ? "size-5 rounded-md text-[11px]" : "size-[30px] text-[16px]"
          }`}
        >
          {tip.chip.text}
        </span>
      )}
      <div role="status" aria-live="polite" className="grid min-w-0 flex-1">
        <b className={`truncate font-ft-display font-normal leading-[1.1] ${compact ? "text-[13px]" : "text-[15px]"}`}>{tip.line}</b>
        {tip.sub && !compact && (
          <span className="mt-px font-ft-body text-[11.5px] font-extrabold leading-tight text-ft-ink/70">{tip.sub}</span>
        )}
      </div>
      <button
        type="button"
        onClick={onGotIt}
        aria-label="Got it"
        className={`relative flex-none cursor-pointer rounded-full border-[2.5px] border-ft-ink bg-ft-face p-0 font-ft-body font-extrabold leading-none text-ft-ink before:absolute before:-inset-[11px] before:content-[''] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-blue ${
          compact ? "size-[18px] text-[11px]" : "size-6 text-[14px]"
        }`}
      >
        <span aria-hidden>&times;</span>
      </button>
      {/* Tail: a square turned 45 degrees, outlined on the two sides that face the pile. */}
      {!inline && (
        <span
          aria-hidden
          style={{ left: spot!.tailX }}
          className={`absolute -translate-x-1/2 rotate-45 border-b-[3px] border-r-[3px] border-ft-ink bg-ft-cream ${
            compact ? "-bottom-[6px] size-2" : "-bottom-[8px] size-2.5"
          }`}
        />
      )}
    </div>
  );
}

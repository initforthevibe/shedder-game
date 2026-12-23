"use client";

import { useEffect, useState } from "react";
import { GameOver } from "@/components/table/GameOver";
import { HandRow } from "@/components/table/HandRow";
import { JumpBar } from "@/components/table/JumpBar";
import { jumpTargets } from "@/components/table/handGroups";
import { handLayout } from "@/components/table/handLayout";
import { tableSizes, type SizeTier } from "@/components/table/tableSizes";
import { TableSizesProvider } from "@/components/table/tableSizesContext";
import { MomentStates } from "./MomentStates";
import { PopupStates } from "./PopupStates";
import { SAMPLE_LEGAL, SAMPLE_LONG_HAND } from "./JumpBarStates";
import { TaxStates } from "./TaxStates";

/**
 * The desktop size tiers, for the pieces that need a desktop window to be seen otherwise: a
 * 16-card hand in a 704px column (the sliding row with its Earlier / Later buttons and the
 * wheel, the jump bar), the pop-ups, the stupid tax and the moments, all drawn with the chosen
 * tier's sizes (the provider is what the stage wraps its table in), and the game-over panel at
 * its desktop size. Nothing here is scaled.
 */
const noop = () => {};
const PLAYERS = [
  { profile_id: "p0", display_name: "Pascal", avatar: "gorilla" },
  { profile_id: "p1", display_name: "Mara", avatar: "frog" },
  { profile_id: "p2", display_name: "Kit", avatar: "punk" },
  { profile_id: "p3", display_name: "Joris Longname I", avatar: "shithead" },
];

function DesktopHand() {
  const sizes = tableSizes("desktopLg");
  const [rowEl, setRowEl] = useState<HTMLDivElement | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  useEffect(() => {
    if (!rowEl) return;
    const ro = new ResizeObserver((entries) => setRowWidth(Math.round(entries[0]?.contentRect.width ?? 0)));
    ro.observe(rowEl);
    return () => ro.disconnect();
  }, [rowEl]);
  const stacks = SAMPLE_LONG_HAND.map((c) => ({ key: c.id, rank: c.rank, cards: [c] }));
  const layout = handLayout({ count: stacks.length, rowWidth, cardWidth: sizes.hand.cardW, minVisible: sizes.hand.minVisible });
  return (
    <TableSizesProvider value={sizes}>
      <div data-testid="desktop-hand" className="w-[704px] max-w-full border-y-2 border-dashed border-white/15 bg-ft-felt">
        <JumpBar targets={jumpTargets(SAMPLE_LONG_HAND)} step={layout.step} scroller={rowEl} />
        <HandRow
          stacks={stacks}
          cardCount={stacks.length}
          grouped={false}
          layout={layout}
          rowWidth={rowWidth}
          rowRef={setRowEl}
          mode="play"
          legal={SAMPLE_LEGAL}
          selected={[SAMPLE_LONG_HAND[3].id]}
          swapHandId={null}
          onToggleCard={noop}
          onTapStack={noop}
          onSwapSelectHand={noop}
          arrived={new Set()}
          burst={null}
        />
      </div>
    </TableSizesProvider>
  );
}

export function DesktopSizeStates() {
  const [tier, setTier] = useState<Exclude<SizeTier, "phone">>("desktopLg");
  return (
    <div className="flex flex-col gap-8" data-testid="desktop-size-states">
      <div className="flex gap-2" role="group" aria-label="Size tier">
        {(["desktopSm", "desktop", "desktopLg"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tier === t}
            onClick={() => setTier(t)}
            className={`ft-press ft-press-sm relative h-11 cursor-pointer rounded-full border-[3px] border-ft-ink px-4 font-ft-display text-[15px] text-ft-ink ${tier === t ? "bg-ft-gold" : "bg-ft-cream"}`}
          >
            {t === "desktopSm" ? "Compact desktop (under 768px tall)" : t === "desktop" ? "Mid desktop (768 to 819px tall)" : "Large desktop"}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 font-ft-body text-[14px] text-ft-text">16 cards, large tier: 84px cards, 52px strips, Earlier / Later buttons, wheel, jump bar</p>
        <DesktopHand />
      </div>
      <TableSizesProvider value={tableSizes(tier)}>
        <PopupStates />
        <TaxStates />
        <MomentStates />
      </TableSizesProvider>
      <div className="relative h-[680px] w-full max-w-[640px] overflow-hidden rounded-[28px] border-[3px] border-ft-ink bg-ft-felt [transform:translateZ(0)]">
        <GameOver finishedOrder={["p0", "p1", "p2", "p3"]} players={PLAYERS} roomId="none" hostId="p0" currentUserId="p3" onPlayAgain={noop} onQuit={noop} autoFocus={false} desktop />
      </div>
    </div>
  );
}

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import type { Tip } from "@/lib/game/tips/catalogue";
import { handTargetBox, placeBalloon, type BalloonPlacement } from "./coachPlacement";

/**
 * A first-time tip: a cream speech balloon right next to what it talks about (your table cards,
 * or a control), its tail pointing at it. Fixed to the viewport and measured from the target
 * (`[data-tip-target="<name>"]`) and the table column (`[data-table-col]`), re-measured on
 * resize; hidden until measured, so it never flashes in the wrong place. Without its target on
 * screen it shows nothing. "Got it" ends this tip, "Hide tips" turns tips off on this device.
 * `inline` renders it in place with a downward tail (the style guide).
 */
export function CoachBalloon({
  tip,
  onGotIt,
  onHide,
  inline = false,
}: {
  tip: Tip;
  onGotIt: () => void;
  onHide: () => void;
  inline?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<BalloonPlacement | null>(null);

  useLayoutEffect(() => {
    if (inline) return;
    // A hand tip aims at the hand but sits above the controls (`handTargetBox`); with no hand
    // on screen it points at your table cards instead.
    const find = () => {
      const q = (name: string) => document.querySelector<HTMLElement>(`[data-tip-target="${name}"]`);
      if (tip.target !== "hand") return q(tip.target);
      return q("hand") ?? q("myTable");
    };
    const measure = () => {
      const target = find();
      const col = (ref.current?.closest("[data-table-col]") ?? target?.closest("[data-table-col]")) as HTMLElement | null;
      if (!target || !col) {
        setPlace(null);
        return;
      }
      const dock = target.dataset.tipTarget === "hand" ? document.querySelector<HTMLElement>("[data-tip-dock]") : null;
      const box = dock ? handTargetBox(target.getBoundingClientRect(), dock.getBoundingClientRect()) : target.getBoundingClientRect();
      // A target in the desktop side panel (the menu key) may use the panel's width too.
      const colBox = col.getBoundingClientRect();
      const panel = target.closest<HTMLElement>("[data-side-panel]");
      const bounds = panel
        ? { left: colBox.left, right: panel.getBoundingClientRect().right, top: colBox.top, bottom: colBox.bottom }
        : colBox;
      setPlace(placeBalloon(box, bounds, window.innerHeight));
    };
    measure();
    window.addEventListener("resize", measure);
    const target = find();
    const ro = target ? new ResizeObserver(measure) : null;
    if (target && ro) ro.observe(target);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [tip.target, tip.id, inline]);

  const side = inline ? "above" : place?.side ?? "above";
  const style: React.CSSProperties = inline
    ? {}
    : place
      ? { left: place.left, width: place.width, top: place.top, bottom: place.bottom }
      : { visibility: "hidden", left: 0, bottom: 0 };
  const tailStyle: React.CSSProperties = { left: inline ? "50%" : place?.tailX ?? 0 };

  return (
    <div
      ref={ref}
      data-testid="coach-balloon"
      style={style}
      className={`${inline ? "relative mx-auto w-full max-w-[300px]" : "fixed z-[45]"} rounded-[20px] border-[3px] border-ft-ink bg-ft-cream px-3.5 pb-3 pt-2.5 text-ft-ink shadow-[3px_4px_0_#0d0624]`}
    >
      {/* Above the tail (z-[1]): the tail may sit under a key's side, never on top of it. The tail
          still paints over the balloon's own border, which is what joins it to the balloon. */}
      <div key={tip.id} className="ft-popup-in relative z-[1]">
        <p role="status" aria-live="polite" className="font-ft-display text-[17px] font-normal leading-tight">
          {tip.line}
        </p>
        {tip.sub && <p className="mt-1 font-ft-body text-[13px] font-bold leading-snug text-ft-ink/70">{tip.sub}</p>}
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <PillButton variant="secondary" size="sm" className="!px-3 !py-[5px] !text-[13px]" onClick={onHide}>
            Hide tips
          </PillButton>
          <PillButton variant="primary" size="sm" className="!px-3.5 !py-[5px] !text-[13px]" onClick={onGotIt}>
            Got it
          </PillButton>
        </div>
      </div>
      {/* Tail: a square turned 45°, outlined on the two sides that face the target. */}
      <span
        aria-hidden
        style={tailStyle}
        className={`absolute size-4 -translate-x-1/2 rotate-45 bg-ft-cream ${
          side === "above" ? "-bottom-[10px] border-b-[3px] border-r-[3px]" : "-top-[10px] border-l-[3px] border-t-[3px]"
        } border-ft-ink`}
      />
    </div>
  );
}

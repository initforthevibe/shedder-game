import type { ReactNode } from "react";
import type { ActionZone } from "./actionZone";

/**
 * The hand module (spec docs/superpowers/specs/2026-11-20-hand-module-design.md): one rounded, muted
 * panel under the table that holds the action bar and your hand, inset 12px from the screen like the
 * felt so its outline is never cut off. It is quieter than the table (the table is the playing area);
 * on your turn, when the hand is where you act, its border turns gold (`cue`). It fills the lower
 * part's reserved height (the size rule: nothing here may change a size). Phone and desktop layouts
 * only; landscape has no module.
 */
export function HandModule({ cue = false, children }: { cue?: boolean; children: ReactNode }) {
  return (
    <div
      data-hand-module
      className={`ft-pat-lines relative mx-3 flex min-h-0 flex-1 flex-col rounded-[26px] border-[3px] bg-ft-module pt-[5px] [--hand-fade:#232056] ${
        cue ? "ft-module-cue" : "border-ft-ink shadow-[0_5px_0_#0d0624]"
      }`}
    >
      {children}
    </div>
  );
}

/** What the empty hand slot says: your hand is gone, so you play from the table cards (or flip). */
export function emptyHandHint(zone: "hand" | "faceUp" | "hole"): string | null {
  if (zone === "hand") return null;
  return zone === "faceUp" ? "Your hand is empty. Play from your table cards." : "Your hand is empty. Flip a face-down card.";
}

/**
 * The quiet, dashed stand-in for the hand row, so the module keeps its height. It starts 14px below the
 * module top so the action bar keys (which hang a few px lower than the bar) never overlap the dashed
 * line; the box only gets shorter, the module height is unchanged. The hint is italic.
 */
export function EmptyHand({ zone }: { zone: ActionZone | "hand" | "faceUp" | "hole" }) {
  const text = emptyHandHint(zone as "hand" | "faceUp" | "hole");
  if (!text) return null;
  return (
    <div className="mx-2 mb-2 mt-3.5 grid min-h-0 flex-1 place-items-center rounded-[18px] border-2 border-dashed border-white/15 px-4 text-center text-[13px] font-bold italic text-ft-text/70">
      {text}
    </div>
  );
}

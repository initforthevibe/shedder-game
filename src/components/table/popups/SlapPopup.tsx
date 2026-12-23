"use client";

import { useState } from "react";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { useTableSizes } from "../tableSizesContext";
import { focusTile, TablePopup } from "./TablePopup";
import { useWindowLine } from "./useWindowLine";

/** Slap window length shown by the bar. */
export const SLAP_TOTAL_MS = 3000;

/**
 * Slap window pop-up. Sends `{ type: "slap" }`. Mount it with
 * `key={deadline}` so the "slapped" memory resets for the next window.
 */
export function SlapPopup({
  view,
  legal,
  send,
  serverNow,
  autoFocus,
}: {
  view: GameView;
  legal: LegalActions;
  send: (action: Record<string, unknown>) => Promise<void>;
  serverNow: () => number;
  autoFocus?: boolean;
}) {
  const [slapped, setSlapped] = useState(false);
  const { popup } = useTableSizes();
  const hint = useWindowLine("win.slap");
  const interrupt = view.interrupt;
  if (!interrupt || interrupt.kind !== "slap") return null;
  const canSlap = legal.canSlap && !slapped;

  async function handleSlap(e: React.MouseEvent<HTMLButtonElement>) {
    focusTile(e.currentTarget); // the button is about to go: keep focus on the tile
    setSlapped(true);
    await send({ type: "slap" });
  }

  return (
    <TablePopup
      title="Slap window"
      tone="cream"
      deadline={interrupt.deadline}
      totalMs={SLAP_TOTAL_MS}
      serverNow={serverNow}
      autoFocus={autoFocus}
      needsAction={canSlap}
      hint={hint}
    >
      {canSlap ? (
        <button
          type="button"
          onClick={handleSlap}
          className={`ft-press ft-press-lg relative grid ${popup.slap} cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-red font-ft-display font-normal leading-none text-white`}
        >
          SLAP!
        </button>
      ) : slapped ? (
        <p className={`py-3 font-ft-display ${popup.wait} font-normal`}>Slapped! Waiting…</p>
      ) : (
        <p className={`py-3 ${popup.line}`}>Watching the slap window…</p>
      )}
    </TablePopup>
  );
}

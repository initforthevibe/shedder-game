"use client";

import { useState, useSyncExternalStore } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { LANDSCAPE_MIN_HEIGHT } from "./tableLayout";

const QUERY = `(max-height: ${LANDSCAPE_MIN_HEIGHT - 1}px)`;

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True while the window is too short for the landscape table (under LANDSCAPE_MIN_HEIGHT). */
function useTooShort(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/**
 * The last resort of the landscape layout (DEV-588): a phone held sideways with so little height
 * (under 300px, say a keyboard or a split view) that the hand row, the keys and the pile no longer
 * fit. A small notice asks to turn the phone upright; "Keep playing here" dismisses it for this
 * sitting. Nothing under it is changed, so dismissing it is always safe.
 */
export function RotateNotice() {
  const tooShort = useTooShort();
  const [dismissed, setDismissed] = useState(false);
  if (!tooShort || dismissed) return null;
  return (
    <div role="dialog" aria-label="Rotate your phone" className="fixed inset-0 z-[60] flex items-center justify-center bg-ft-shadow/85 px-6">
      <div className="flex max-w-[420px] flex-col items-center gap-2 rounded-[22px] border-[3px] border-ft-ink bg-ft-panel px-5 py-3 text-center shadow-[0_5px_0_#0d0624]">
        <h2 className="font-ft-display text-[20px] font-normal leading-tight">Rotate your phone</h2>
        <p className="text-[13px] font-bold leading-snug text-ft-text/85">
          There is not enough height here for the table. Turn your phone upright, or make the window taller.
        </p>
        <PillButton variant="secondary" size="sm" onClick={() => setDismissed(true)}>
          Keep playing here
        </PillButton>
      </div>
    </div>
  );
}

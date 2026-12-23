"use client";

import { useEffect, useState } from "react";
import { useSendLatch } from "./popups/useSendLatch";
import { PillButton } from "@/components/ui/PillButton";
import type { TaxPick } from "./taxPick";
import { useTableSizes } from "./tableSizesContext";
import { taxAction } from "./taxPick";

/** Under this many seconds the forfeit timer turns red (as in the old overlay). */
const URGENT_SECONDS = 30;

/**
 * "Forfeits 4:32": the time left to collect the tax, read through the server clock. Owns its
 * interval, so only this pill re-renders on a tick, never the table. Hidden from screen
 * readers (it would chatter). Mount with `key={deadline}`.
 */
function TaxTimer({ deadline, serverNow }: { deadline: number; serverNow: () => number }) {
  const { action } = useTableSizes();
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - serverNow()));
  useEffect(() => {
    const id = setInterval(() => setRemaining(Math.max(0, deadline - serverNow())), 500);
    return () => clearInterval(id);
  }, [deadline, serverNow]);
  const secs = Math.ceil(remaining / 1000);
  if (secs <= 0) return null; // out of time: no "Forfeits 0:00"
  const text = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <span
      aria-hidden
      data-testid="tax-timer"
      className={`whitespace-nowrap rounded-full border-2 border-ft-ink px-2 font-ft-display ${action.taxTimer} tabular-nums shadow-[0_2px_0_#1a1340] ${
        secs <= URGENT_SECONDS ? "bg-ft-red text-white" : "bg-ft-cream text-ft-ink"
      }`}
    >
      Forfeits {text}
    </span>
  );
}

/**
 * Replaces the action bar during the stupid tax (44px, same grid): the forfeit timer at the
 * left, and for the winner a "Swap" button in the centre (disabled until a card to take and
 * a card to give are picked; "Swapping…" while sending; back after a failure, picks kept
 * because they live in the stage). The emote picker stays at the right end. The sentence that
 * says what to do is the status line above, so it is announced once.
 */
export function TaxBar({
  isWinner,
  seat,
  pick,
  deadline,
  serverNow,
  send,
  emotePicker,
}: {
  isWinner: boolean;
  /** Your seat; null for a spectator, who gets the timer only. */
  seat: number | null;
  pick: TaxPick;
  /** `view.turnDeadline`; 0 = none. */
  deadline: number;
  serverNow: () => number;
  send: (action: Record<string, unknown>) => Promise<void>;
  emotePicker?: React.ReactNode;
}) {
  // The latch is a ref, so a second tap in the same frame cannot send twice. It releases when
  // the send settles: back after a failure with the picks kept; on success the phase leaves
  // stupid tax and this unmounts.
  const { action: sz } = useTableSizes();
  const { pending: sending, run } = useSendLatch();
  const action = seat !== null ? taxAction(pick, seat) : null;

  function swap() {
    if (!action) return;
    void run(() => send(action));
  }

  return (
    <div className={`grid ${sz.h} shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 px-3 max-[359px]:gap-1 max-[359px]:px-2`}>
      <div className="flex min-w-0 items-center">
        {deadline > 0 && <TaxTimer key={deadline} deadline={deadline} serverNow={serverNow} />}
      </div>
      <div className="flex items-center justify-center">
        {isWinner && seat !== null && (
          <PillButton
            variant="primary"
            size="sm"
            className={sz.taxPill}
            disabled={!action || sending}
            onClick={swap}
          >
            {sending ? "Swapping…" : "Swap"}
          </PillButton>
        )}
      </div>
      <div className="flex min-w-0 justify-end">{emotePicker && <div className="relative flex-none">{emotePicker}</div>}</div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

/** Last stretch of a window: the bar and the seconds turn red. */
export const RED_AT_MS = 5000;

/**
 * When a window turns red: the last five seconds, but a window shorter than five seconds
 * (the 3 s slap) only in its last third, so it is not red throughout.
 */
export function redAtMs(totalMs: number | undefined): number {
  return totalMs !== undefined && totalMs < RED_AT_MS ? totalMs / 3 : RED_AT_MS;
}

/**
 * Milliseconds left until `deadline`, read through the server clock (`serverNow`), re-read
 * every `everyMs`. State lives here, so only the small component that calls it re-renders
 * on a tick, never the table. Mount it with `key={deadline}` so a new window starts fresh.
 */
function useRemaining(deadline: number, serverNow: () => number, everyMs: number): number {
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - serverNow()));
  useEffect(() => {
    const id = setInterval(() => setRemaining(Math.max(0, deadline - serverNow())), everyMs);
    return () => clearInterval(id);
  }, [deadline, serverNow, everyMs]);
  return remaining;
}

/** The bar along the bottom edge of a pop-up: cream draining to nothing, red in the last five seconds. */
export function CountdownBar({
  deadline,
  totalMs,
  serverNow,
}: {
  deadline: number;
  totalMs: number;
  serverNow: () => number;
}) {
  const remaining = useRemaining(deadline, serverNow, 100);
  const pct = Math.max(0, Math.min(100, (remaining / totalMs) * 100));
  return (
    <span aria-hidden className="block h-2.5 w-full bg-ft-ink">
      <span
        data-testid="popup-countdown-bar"
        className={`block h-full ${remaining <= redAtMs(totalMs) ? "bg-ft-red" : "bg-ft-cream"}`}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

/** Whole seconds left, as a small pill; red in the last five seconds. Hidden from screen readers (it would chatter). */
export function CountdownSeconds({
  deadline,
  serverNow,
  totalMs,
  className = "",
}: {
  deadline: number;
  serverNow: () => number;
  /** The window's length, so a short window does not start red (see `redAtMs`). */
  totalMs?: number;
  className?: string;
}) {
  const remaining = useRemaining(deadline, serverNow, 250);
  const secs = Math.ceil(remaining / 1000);
  return (
    <span
      aria-hidden
      data-testid="popup-countdown-seconds"
      className={`rounded-full border-2 border-ft-ink px-2 font-ft-display text-[13px] leading-[18px] tabular-nums ${
        remaining <= redAtMs(totalMs) ? "bg-ft-red text-white" : "bg-ft-cream text-ft-ink"
      } ${className}`}
    >
      {secs}s
    </span>
  );
}

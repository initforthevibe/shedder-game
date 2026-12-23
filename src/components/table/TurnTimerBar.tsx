"use client";

import { useEffect, useReducer } from "react";

interface TurnTimerBarProps {
  deadline: number;        // view.turnDeadline (0 = no deadline)
  turnMs: number;          // total turn budget
  serverNow: () => number; // clock-skew-corrected now
  heightClass?: string;    // track height; default h-1.5
  hideWhenInactive?: boolean; // hide entirely instead of keeping an empty track
}

/**
 * Self-ticking turn countdown. Owns its own 500ms interval so ONLY this leaf
 * re-renders each tick, not the whole game table. Drains left to right,
 * gold normally, red under 10s. Uses serverNow() for skew-corrected timing.
 */
export default function TurnTimerBar({
  deadline,
  turnMs,
  serverNow,
  heightClass = "h-1.5",
  hideWhenInactive = false,
}: TurnTimerBarProps) {
  const active = deadline > 0 && turnMs > 0;
  // The interval only asks for a re-render; the time left is read from the clock while rendering.
  const [, tick] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [deadline, turnMs, active]);

  if (!active && hideWhenInactive) return null;

  const remainingMs = active ? Math.max(0, deadline - serverNow()) : 0;
  const secs = Math.ceil(remainingMs / 1000);
  const pct = active ? Math.min(100, (remainingMs / turnMs) * 100) : 0;
  const low = active && secs < 10;
  return (
    <div className={`${heightClass} relative w-full shrink-0 bg-ft-panel`}>
      <div
        className="h-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: low ? "var(--color-ft-red)" : "var(--color-ft-gold)" }}
      />
    </div>
  );
}

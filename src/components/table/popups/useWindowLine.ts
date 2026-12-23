"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { WINDOW_LINES, type WindowLineId } from "@/lib/game/tips/catalogue";
import { markTipSeen, readTips, type TipsState } from "@/lib/game/tips/tipsPref";

/** How long a window's hint stays up before it counts as seen (a window lasts 3 to 6 seconds). */
export const WINDOW_LINE_SEEN_MS = 2000;

/** Whether a window's hint should show for this device's tips state: tips on and not yet seen. */
export function windowLineVisible(tips: TipsState, id: WindowLineId): boolean {
  return tips.on && !tips.seen.has(id);
}

const noop = () => () => {};

/**
 * True in the browser once hydration is over (and at once for a pop-up mounted later, as on a live
 * table); false on the server and for the hydrating render, so the markup never differs (DEV-1169).
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/**
 * The one-line hint for a timed window's pop-up (slap, joker stand-off, ace nomination), or null.
 * Decided once, from the device's stored tips state, as soon as the pop-up is on screen in the
 * browser, so the line never vanishes under the player mid-window; null on the server and while
 * hydrating, since the server cannot know what this device has seen. It counts as seen after
 * `WINDOW_LINE_SEEN_MS` on screen (not on open: a pop-up that re-mounts must still show it).
 */
export function useWindowLine(id: WindowLineId): string | null {
  const hydrated = useHydrated();
  const [show, setShow] = useState<boolean | null>(() => (hydrated ? windowLineVisible(readTips(), id) : null));
  // A pop-up rendered on the server decides right after hydration (React's adjust-state-in-render).
  if (show === null && hydrated) setShow(windowLineVisible(readTips(), id));
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => markTipSeen(id), WINDOW_LINE_SEEN_MS);
    return () => clearTimeout(t);
  }, [show, id]);
  return show ? WINDOW_LINES[id] : null;
}

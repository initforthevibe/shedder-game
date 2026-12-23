import { useSyncExternalStore } from "react";

/**
 * Per-device tips state in localStorage: tips on or off, the tips already seen, and whether the
 * practice tour was seen. Blocked storage (private mode): tips stay on and the state lives in
 * memory for the page's life, so a tip still does not repeat within one sitting.
 */
export const TIPS_KEY = "shithead.tips";
/** The swap balloon's old per-device switch (2026-11-15), folded into the tips state. */
export const LEGACY_SWAP_COACH_KEY = "shithead.swapCoach";
const LEGACY_SWAP_IDS = ["swap.start", "swap.pickFaceUp", "swap.pickHand", "swap.done"];

export interface TipsState {
  on: boolean;
  seen: ReadonlySet<string>;
  tour: boolean;
}

export const DEFAULT_TIPS: TipsState = { on: true, seen: new Set(), tour: false };

/** Parses the stored JSON; anything malformed counts as a fresh device. */
export function parseTips(raw: string | null): TipsState {
  if (!raw) return DEFAULT_TIPS;
  try {
    const v = JSON.parse(raw) as { on?: unknown; seen?: unknown; tour?: unknown };
    return {
      on: v.on !== false,
      seen: new Set(Array.isArray(v.seen) ? v.seen.filter((x): x is string => typeof x === "string") : []),
      tour: v.tour === true,
    };
  } catch {
    return DEFAULT_TIPS;
  }
}

export function serializeTips(s: TipsState): string {
  return JSON.stringify({ on: s.on, seen: [...s.seen].sort(), tour: s.tour });
}

/** A device that hid the swap balloon before the tips system: those four tips count as seen. */
export function migrateLegacy(tipsRaw: string | null, swapCoachRaw: string | null): TipsState {
  const s = parseTips(tipsRaw);
  if (tipsRaw !== null || swapCoachRaw !== "hidden") return s;
  return { ...s, seen: new Set([...s.seen, ...LEGACY_SWAP_IDS]) };
}

let state: TipsState | null = null;
const listeners = new Set<() => void>();

function load(): TipsState {
  try {
    const ls = window.localStorage;
    const raw = ls.getItem(TIPS_KEY);
    const legacy = ls.getItem(LEGACY_SWAP_COACH_KEY);
    const s = migrateLegacy(raw, legacy);
    if (raw === null && legacy !== null) {
      ls.setItem(TIPS_KEY, serializeTips(s));
      ls.removeItem(LEGACY_SWAP_COACH_KEY);
    }
    return s;
  } catch {
    return DEFAULT_TIPS;
  }
}

function read(): TipsState {
  if (state === null) state = load();
  return state;
}

function write(next: TipsState): void {
  state = next;
  try {
    window.localStorage.setItem(TIPS_KEY, serializeTips(next));
  } catch {
    // storage unavailable: the in-memory state still holds for this page
  }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === TIPS_KEY) {
      state = null; // another tab changed it: re-read
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current tips state (call from event handlers, e.g. the practice start). */
export function readTips(): TipsState {
  return read();
}

export function markTipSeen(id: string): void {
  const s = read();
  if (s.seen.has(id)) return;
  write({ ...s, seen: new Set([...s.seen, id]) });
}

export function setTipsOn(on: boolean): void {
  write({ ...read(), on });
}

export function markTourSeen(): void {
  const s = read();
  if (!s.tour) write({ ...s, tour: true });
}

/** "Show tips again": every tip and the practice tour come back, and tips are on. */
export function resetTips(): void {
  write({ on: true, seen: new Set(), tour: false });
}

/** The tips state of this device. Server snapshot: a fresh device. */
export function useTips(): TipsState {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_TIPS);
}

import { useSyncExternalStore } from "react";

/**
 * Per-device choice to see the rail chat as a "Rail" tab in the chat sheet while you PLAY a league
 * game. Off by default (owner decision 2026-11-20): players do not see what the rail says unless
 * they turn it on, and while it is off there is no unread dot and nothing is subscribed.
 */
export const RAIL_CHAT_KEY = "shithead.railChat";

/** Only the exact string "on" turns it on. */
export function parseRailChatPref(raw: string | null): boolean {
  return raw === "on";
}

const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return parseRailChatPref(window.localStorage.getItem(RAIL_CHAT_KEY));
  } catch {
    return false; // private mode / blocked storage
  }
}

export function setRailChatPref(on: boolean): void {
  try {
    window.localStorage.setItem(RAIL_CHAT_KEY, on ? "on" : "off");
  } catch {
    // storage unavailable: nothing to persist
  }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === RAIL_CHAT_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether this device shows the Rail tab to players, plus a setter. Server snapshot: off. */
export function useRailChatPref(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  return [on, setRailChatPref];
}

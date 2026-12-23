import { useSyncExternalStore } from "react";

/** Per-device switch for grouping the hand by rank. Stored in localStorage; off by default. */
export const HAND_GROUP_KEY = "shithead.handGroup";

/** Only the exact string "on" turns grouping on. */
export function parseHandGroup(raw: string | null): boolean {
  return raw === "on";
}

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function read(): boolean {
  try {
    return parseHandGroup(window.localStorage.getItem(HAND_GROUP_KEY));
  } catch {
    return false; // private mode / blocked storage
  }
}

function setHandGroup(on: boolean): void {
  try {
    window.localStorage.setItem(HAND_GROUP_KEY, on ? "on" : "off");
  } catch {
    // storage unavailable: nothing to persist
  }
  emit();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === HAND_GROUP_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether this device groups its hand by rank, plus a setter. Server snapshot: off. */
export function useHandGroup(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  return [on, setHandGroup];
}

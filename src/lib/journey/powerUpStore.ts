"use client";

import { useSyncExternalStore } from "react";
import { earnedPowerUps, inventoryOf, mergeSpent, addCounts, parseSpent, ZERO_POWER_UPS, type PowerUpCounts } from "./powerUps";
import { getJourneyProgress, useJourneyProgress } from "./store";

/**
 * The power-ups this device has spent (DEV-1165): a small module-level store over `localStorage`
 * (`shithead.journey.powerUps`), the same shape as the progress store in store.ts. Only spent counts
 * live here; what was earned comes from the progress, so the inventory is earned minus spent and a
 * spent record that arrives before its progress (a new device) is never lost and never negative.
 * Every storage read and write is in a try/catch; when storage is blocked the counts live in memory
 * for the sitting. Spent only goes up: `setSpentPowerUps` merges by the larger count.
 */
export const POWER_UPS_STORAGE_KEY = "shithead.journey.powerUps";

const EMPTY: PowerUpCounts = Object.freeze({ ...ZERO_POWER_UPS }) as PowerUpCounts;

let memoryRaw: string | null = null;
let cachedRaw: string | null | undefined;
let cachedValue: PowerUpCounts = EMPTY;

const reactListeners = new Set<() => void>();
const changeListeners = new Set<(spent: PowerUpCounts) => void>();
let storageListening = false;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(POWER_UPS_STORAGE_KEY);
  } catch {
    return memoryRaw; // private mode / blocked storage
  }
}

function parseStored(raw: string | null): PowerUpCounts {
  if (raw === null) return EMPTY;
  try {
    return parseSpent(JSON.parse(raw));
  } catch {
    return EMPTY;
  }
}

/** The spent counts of this device. A stable object until the stored text changes. */
export function getSpentPowerUps(): PowerUpCounts {
  if (typeof window === "undefined") return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parseStored(raw);
  }
  return cachedValue;
}

function write(next: PowerUpCounts): void {
  const text = JSON.stringify({ blockers: next.blockers, draws: next.draws, startJokers: next.startJokers });
  memoryRaw = text;
  try {
    window.localStorage.setItem(POWER_UPS_STORAGE_KEY, text);
  } catch {
    // storage unavailable: the in-memory copy keeps this sitting going
  }
}

function notify(): void {
  reactListeners.forEach((l) => l());
  const spent = getSpentPowerUps();
  changeListeners.forEach((l) => {
    try {
      l(spent);
    } catch {
      // a listener must never break the store
    }
  });
}

function ensureStorageListener(): void {
  if (storageListening || typeof window === "undefined") return;
  storageListening = true;
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === POWER_UPS_STORAGE_KEY) notify();
  });
}

const same = (a: PowerUpCounts, b: PowerUpCounts) => a.blockers === b.blockers && a.draws === b.draws && a.startJokers === b.startJokers;

/**
 * Merges the counts into the device's by the larger count per kind (the account's answer, DEV-1165
 * sync): it never lowers a count. Listeners fire only when something changed.
 */
export function setSpentPowerUps(next: PowerUpCounts): void {
  if (typeof window === "undefined") return;
  const current = getSpentPowerUps();
  const merged = mergeSpent(current, next);
  if (same(merged, current)) return;
  write(merged);
  notify();
}

/** Adds what a passed game used to the spent counts. Returns the counts after the call. */
export function recordSpent(used: PowerUpCounts): PowerUpCounts {
  if (typeof window === "undefined") return EMPTY;
  const current = getSpentPowerUps();
  const next = addCounts(current, used);
  if (same(next, current)) return current;
  write(next);
  notify();
  return getSpentPowerUps();
}

/** Calls `listener` with the new counts after every change, here or in another tab. Returns the unsubscribe function. */
export function onSpentChange(listener: (spent: PowerUpCounts) => void): () => void {
  ensureStorageListener();
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function subscribe(onChange: () => void): () => void {
  ensureStorageListener();
  reactListeners.add(onChange);
  return () => {
    reactListeners.delete(onChange);
  };
}

/** What this device can bring into a game right now: earned from the progress minus spent, never below 0. Not reactive. */
export function getPowerUpInventory(): PowerUpCounts {
  return inventoryOf(earnedPowerUps(getJourneyProgress()), getSpentPowerUps());
}

/** The inventory as a hook: earned (from the progress) minus spent, re-rendering when either changes. */
export function usePowerUpInventory(): PowerUpCounts {
  const { progress } = useJourneyProgress();
  const spent = useSyncExternalStore(subscribe, getSpentPowerUps, () => EMPTY);
  return inventoryOf(earnedPowerUps(progress), spent);
}

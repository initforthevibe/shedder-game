"use client";

import { useSyncExternalStore } from "react";
import {
  JOURNEY_STORAGE_KEY,
  parseProgress,
  recordWin as applyWin,
  serializeProgress,
  type JourneyProgress,
} from "./progress";
import { parseSeen, SEEN_STORAGE_KEY, serializeSeen } from "./rewards";

/**
 * The device's journey progress (DEV-594): a small module-level store over `localStorage`
 * (`shithead.journey`, via `parseProgress` / `serializeProgress`) with a React hook on top, the same
 * shape as `useSidePanelCollapsed`. Every storage read and write is in a try/catch; when storage is
 * blocked the progress lives in memory for the sitting. Other tabs are followed through the
 * `storage` event. The journey is local first: nothing here touches the network.
 *
 * Syncing to an account (the server side, DEV-595) attaches through `onJourneyProgressChange`,
 * never by editing the components.
 */
const EMPTY: JourneyProgress = Object.freeze({}) as JourneyProgress;

// In-memory copy of the stored text: the fallback when storage throws, and the cache key for the
// parsed snapshot (useSyncExternalStore needs the same object back until the data changes).
let memoryRaw: string | null = null;
let cachedRaw: string | null | undefined;
let cachedValue: JourneyProgress = EMPTY;

const reactListeners = new Set<() => void>();
const changeListeners = new Set<(progress: JourneyProgress) => void>();
let storageListening = false;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(JOURNEY_STORAGE_KEY);
  } catch {
    return memoryRaw; // private mode / blocked storage
  }
}

/** The current progress. A stable object until the stored text changes. */
export function getJourneyProgress(): JourneyProgress {
  if (typeof window === "undefined") return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = raw === null ? EMPTY : parseProgress(raw);
  }
  return cachedValue;
}

function writeProgress(next: JourneyProgress, empty: boolean): void {
  const text = empty ? null : serializeProgress(next);
  memoryRaw = text;
  try {
    if (text === null) window.localStorage.removeItem(JOURNEY_STORAGE_KEY);
    else window.localStorage.setItem(JOURNEY_STORAGE_KEY, text);
  } catch {
    // storage unavailable: the in-memory copy keeps this sitting going
  }
}

function notify(): void {
  reactListeners.forEach((l) => l());
  const progress = getJourneyProgress();
  changeListeners.forEach((l) => {
    try {
      l(progress);
    } catch {
      // a listener must never break the store
    }
  });
}

function ensureStorageListener(): void {
  if (storageListening || typeof window === "undefined") return;
  storageListening = true;
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === JOURNEY_STORAGE_KEY) notify();
  });
}

/**
 * Records a win (the human finished first) at a level and star, with the rules of `recordWin` in
 * progress.ts (a locked level, an invalid score or a star at or below the best changes nothing).
 * Returns the progress after the call. Listeners fire only when something changed.
 */
export function recordJourneyWin(level: number, star: number): JourneyProgress {
  const current = getJourneyProgress();
  const next = applyWin(current, level, star);
  if (next === current) return current;
  writeProgress(next, false);
  notify();
  return getJourneyProgress();
}

/**
 * Replaces the device's progress with an already valid map (the merge of the device's and the
 * account's, DEV-595). No win rules apply: a merge of two valid maps is valid. Listeners fire only
 * when something changed.
 */
export function setJourneyProgress(next: JourneyProgress): void {
  const current = getJourneyProgress();
  const same = Object.keys(next).length === Object.keys(current).length && Object.entries(next).every(([l, s]) => current[Number(l)] === s);
  if (same) return;
  writeProgress(next, Object.keys(next).length === 0);
  notify();
}

/** Forgets all progress on this device. */
export function resetJourneyProgress(): void {
  writeProgress(EMPTY, true);
  notify();
}

/**
 * Calls `listener` with the new progress after every change: a win recorded here, a reset, or a
 * change made in another tab. Returns the unsubscribe function. This is the hook the server sync
 * attaches to; a listener that throws is ignored.
 */
export function onJourneyProgressChange(listener: (progress: JourneyProgress) => void): () => void {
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

export interface JourneyProgressApi {
  progress: JourneyProgress;
  recordWin: (level: number, star: number) => JourneyProgress;
  reset: () => void;
}

const API = { recordWin: recordJourneyWin, reset: resetJourneyProgress };

/** The journey progress of this device, plus `recordWin` and `reset`. Server snapshot: nothing beaten. */
export function useJourneyProgress(): JourneyProgressApi {
  const progress = useSyncExternalStore(subscribe, getJourneyProgress, () => EMPTY);
  return { progress, ...API };
}

// Seen rewards ----------------------------------------------------------------

let memorySeen: string | null = null;

/** The reward ids this device has already shown on a result screen. */
export function getSeenRewards(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return parseSeen(window.localStorage.getItem(SEEN_STORAGE_KEY));
  } catch {
    return parseSeen(memorySeen);
  }
}

/** Remembers that these rewards have been shown (once per reward per device). */
export function markRewardsSeen(ids: readonly string[]): void {
  if (ids.length === 0 || typeof window === "undefined") return;
  const text = serializeSeen(new Set([...getSeenRewards(), ...ids]));
  memorySeen = text;
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, text);
  } catch {
    // storage unavailable: the in-memory copy keeps this sitting going
  }
}

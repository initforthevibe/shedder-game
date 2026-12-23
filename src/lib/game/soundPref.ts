import { useSyncExternalStore } from "react";
import type { SoundGroup, SoundPrefs } from "./soundGroups";

/**
 * Per-device switches for the table sounds. Stored in localStorage; all on by default. The
 * master switch (`shithead.sound`) turns everything off; the two group switches (reminders,
 * effects; see `soundGroups.ts`) only matter while it is on. No database, nothing synced.
 */
export const SOUND_KEY = "shithead.sound";
export const SOUND_REMINDERS_KEY = "shithead.sound.reminders";
export const SOUND_EFFECTS_KEY = "shithead.sound.effects";

type Key = typeof SOUND_KEY | typeof SOUND_REMINDERS_KEY | typeof SOUND_EFFECTS_KEY;
const GROUP_KEY: Record<SoundGroup, Key> = { reminders: SOUND_REMINDERS_KEY, effects: SOUND_EFFECTS_KEY };
const ALL_KEYS: readonly Key[] = [SOUND_KEY, SOUND_REMINDERS_KEY, SOUND_EFFECTS_KEY];

/** Everything except the exact string "off" is on. */
export function parseSound(raw: string | null): boolean {
  return raw !== "off";
}

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function readKey(key: Key): boolean {
  try {
    return parseSound(window.localStorage.getItem(key));
  } catch {
    return true; // private mode / blocked storage: keep the default
  }
}

/** Current value of the master switch; also used by the sound helpers (so it must never throw). */
export function readSound(): boolean {
  return readKey(SOUND_KEY);
}

// Fallback for blocked storage, so a switch still has an effect within the page's life.
const memory = new Map<Key, boolean>();

function setKey(key: Key, on: boolean): void {
  try {
    window.localStorage.setItem(key, on ? "on" : "off");
  } catch {
    // storage unavailable: the switch still works until a reload
    memory.set(key, on);
  }
  emit();
}

function snapshotKey(key: Key): boolean {
  const m = memory.get(key);
  return m !== undefined ? m : readKey(key);
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || (ALL_KEYS as readonly string[]).includes(e.key)) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setSound(on: boolean): void {
  setKey(SOUND_KEY, on);
}

/** Whether this device plays the table sounds at all, plus a setter. Server snapshot: on. */
export function useSound(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, () => snapshotKey(SOUND_KEY), () => true);
  return [on, setSound];
}

/** One group's switch (reminders or effects) on this device, plus a setter. Server snapshot: on. */
export function useSoundGroup(group: SoundGroup): [boolean, (on: boolean) => void] {
  const key = GROUP_KEY[group];
  const on = useSyncExternalStore(subscribe, () => snapshotKey(key), () => true);
  return [on, (next: boolean) => setKey(key, next)];
}

/** For the sound helpers: the stored value, or the in-page fallback when storage is blocked. */
export function soundIsOn(): boolean {
  if (typeof window === "undefined") return false;
  return snapshotKey(SOUND_KEY);
}

/** The three switches as the sound helpers read them. Off on the server. */
export function readSoundPrefs(): SoundPrefs {
  if (typeof window === "undefined") return { master: false, reminders: false, effects: false };
  return {
    master: snapshotKey(SOUND_KEY),
    reminders: snapshotKey(SOUND_REMINDERS_KEY),
    effects: snapshotKey(SOUND_EFFECTS_KEY),
  };
}

/** Runs `cb` whenever a switch changes (this page or another tab). Returns the unsubscribe. */
export function onSoundChange(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || (ALL_KEYS as readonly string[]).includes(e.key)) cb();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

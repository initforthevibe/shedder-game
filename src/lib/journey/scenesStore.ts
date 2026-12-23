import type { SceneId } from "./scenes";
import { mergeSeenScenes, parseSeenScenes, SCENES_STORAGE_KEY, serializeSeenScenes } from "./scenesSeen";

/**
 * The scenes this device has shown (DEV-825): `localStorage` under `shithead.journey.scenes`, parsed
 * defensively. When storage is blocked the set lives in memory for the sitting. Never throws.
 */
let memoryRaw: string | null = null;

export function getSeenScenes(): Set<SceneId> {
  if (typeof window === "undefined") return new Set();
  try {
    return parseSeenScenes(window.localStorage.getItem(SCENES_STORAGE_KEY) ?? memoryRaw);
  } catch {
    return parseSeenScenes(memoryRaw);
  }
}

/** Replaces the device's set with `next` (a union the caller already made). Returns what is stored. */
export function setSeenScenes(next: ReadonlySet<string>): Set<SceneId> {
  const merged = mergeSeenScenes(next, new Set());
  if (typeof window === "undefined") return merged;
  const text = serializeSeenScenes(merged);
  memoryRaw = text;
  try {
    window.localStorage.setItem(SCENES_STORAGE_KEY, text);
  } catch {
    // storage unavailable: the in-memory copy keeps this sitting going
  }
  return merged;
}

/** Remembers one scene as seen (union with what is stored). */
export function markSceneSeenLocal(id: SceneId): Set<SceneId> {
  return setSeenScenes(new Set([...getSeenScenes(), id]));
}

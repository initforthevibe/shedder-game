import { isSceneId, MAX_SCENE_ID_LENGTH, SCENE_IDS, type SceneId } from "./scenes";

/**
 * Which scenes a player has already seen (DEV-825, owner decision 3): kept on the device under
 * `shithead.journey.scenes` (the fast cache and the fallback) and on the account, merged by union, like
 * journey progress but simpler (nothing is ever un-seen). Pure; never throws.
 */
export const SCENES_STORAGE_KEY = "shithead.journey.scenes";

/** Most ids a request may carry (the real list is shorter; this only bounds the body). */
export const MAX_SCENES_PER_REQUEST = 64;

/** The seen ids in a stored text or wire value. Garbage, unknown ids and duplicates are dropped. */
export function parseSeenScenes(raw: unknown): Set<SceneId> {
  try {
    const value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    const wrapped = value && typeof value === "object" ? (value as { seen?: unknown }).seen : undefined;
    const list: unknown[] = Array.isArray(value) ? value : Array.isArray(wrapped) ? wrapped : [];
    return new Set(list.filter(isSceneId));
  } catch {
    return new Set();
  }
}

export function serializeSeenScenes(seen: ReadonlySet<string>): string {
  return JSON.stringify({ v: 1, seen: SCENE_IDS.filter((id) => seen.has(id)) });
}

/** Union of two seen sets, in story order. */
export function mergeSeenScenes(a: ReadonlySet<string>, b: ReadonlySet<string>): Set<SceneId> {
  return new Set(SCENE_IDS.filter((id) => a.has(id) || b.has(id)));
}

export function sameSeenScenes(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return SCENE_IDS.every((id) => a.has(id) === b.has(id));
}

/** What to do after a pull: the merged set, whether the device must be rewritten and whether the account must be told. */
export function reconcileScenes(
  local: ReadonlySet<string>,
  server: ReadonlySet<string>,
): { merged: Set<SceneId>; writeLocal: boolean; pushServer: boolean } {
  const merged = mergeSeenScenes(local, server);
  return { merged, writeLocal: !sameSeenScenes(merged, local), pushServer: !sameSeenScenes(merged, server) };
}

/**
 * Validates a POST body `{ seen: string[] }`. Null when the shape is wrong (not an object, `seen` not an
 * array of at most 64 short strings): a 400. Ids that are well formed but not a known scene are dropped
 * silently, so a newer client with a later scene never breaks an older server.
 */
export function parseScenesPush(body: unknown): SceneId[] | null {
  if (typeof body !== "object" || body === null) return null;
  const seen = (body as { seen?: unknown }).seen;
  if (!Array.isArray(seen) || seen.length > MAX_SCENES_PER_REQUEST) return null;
  const out = new Set<SceneId>();
  for (const id of seen) {
    if (typeof id !== "string" || id.length === 0 || id.length > MAX_SCENE_ID_LENGTH) return null;
    if (isSceneId(id)) out.add(id);
  }
  return SCENE_IDS.filter((id) => out.has(id));
}

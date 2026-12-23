import type { SceneId } from "./scenes";
import { parseSeenScenes } from "./scenesSeen";

/**
 * Browser calls that keep the seen scenes on the account (DEV-825), shaped like `sync.ts`: they never throw
 * and never show server text. The answer is the account's seen set, or null when it could not be had
 * (signed out, offline, rate limited, the route not live yet). The caller merges (`reconcileScenes`).
 */
const URL_SCENES = "/api/journey/scenes";

async function readSeen(res: Response): Promise<Set<SceneId> | null> {
  if (!res.ok) return null;
  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) return null;
  const seen = (body as { seen?: unknown }).seen;
  return Array.isArray(seen) ? parseSeenScenes(seen) : null;
}

export async function pullScenes(): Promise<Set<SceneId> | null> {
  try {
    return await readSeen(await fetch(URL_SCENES, { credentials: "same-origin", cache: "no-store" }));
  } catch {
    return null;
  }
}

export async function pushScenes(seen: ReadonlySet<string>): Promise<Set<SceneId> | null> {
  try {
    return await readSeen(
      await fetch(URL_SCENES, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seen: [...seen] }),
      }),
    );
  } catch {
    return null;
  }
}

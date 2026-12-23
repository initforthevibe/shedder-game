import { parseProgress, type JourneyProgress } from "./progress";

/**
 * Browser calls that keep the journey progress on the account (DEV-595). They never throw and never
 * show server text: the answer is the account's progress, or null when it could not be had (signed
 * out, offline, rate limited, the route not live yet). Nothing here touches the local store; the
 * caller merges (`mergeProgress`) and writes.
 *
 * Wiring (the screens own it):
 *   on sign-in / mount:  const server = await pullProgress();
 *                        if (server) { merged = mergeProgress(local, server); store.set(merged);
 *                                      if (!sameProgress(merged, server)) await pushProgress(merged); }
 *   on every change:     onJourneyProgressChange((p) => void pushProgress(p));   // optionally debounced
 */

const URL_PROGRESS = "/api/journey/progress";

async function readProgress(res: Response): Promise<JourneyProgress | null> {
  if (!res.ok) return null;
  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) return null;
  return parseProgress((body as { progress?: unknown }).progress);
}

/** GET: the account's own progress. */
export async function pullProgress(): Promise<JourneyProgress | null> {
  try {
    return await readProgress(await fetch(URL_PROGRESS, { credentials: "same-origin", cache: "no-store" }));
  } catch {
    return null;
  }
}

/** POST the whole local map; the answer is the account's progress after the server's rules. */
export async function pushProgress(progress: JourneyProgress): Promise<JourneyProgress | null> {
  try {
    const wire: Record<string, number> = {};
    for (const [level, star] of Object.entries(progress)) wire[level] = star;
    return await readProgress(
      await fetch(URL_PROGRESS, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: wire }),
      }),
    );
  } catch {
    return null;
  }
}

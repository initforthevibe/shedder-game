/** The two modes whose finished games are counted per day (live games are in `game_results`). */
export type ActivityMode = "practice" | "journey";

/** The request body of POST /api/activity, or null when it is not exactly `{ mode }` with a known mode. */
export function parseActivityBody(body: unknown): { mode: ActivityMode } | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "mode") return null;
  const mode = (body as { mode: unknown }).mode;
  return mode === "practice" || mode === "journey" ? { mode } : null;
}

import type { LiveGame } from "./liveNow";

// Pure rules of the "Live now" strip on a league page (spec 2.2, 2.6). No React, no fetch.

/** The strip's state: not shown (null), or a list (possibly empty, which also shows nothing). */
export type LiveStripState = LiveGame[] | null;

/**
 * What the strip holds after one poll. A success replaces the list. 401, 404 and 429 hide the strip
 * (a non-member must never see an error, and an unknown or limited answer says nothing worth
 * showing). Anything else (a network hiccup, a 5xx) keeps what was on screen, so a flaky poll does
 * not make the strip flicker.
 */
export function liveStripAfter(
  prev: LiveStripState,
  result: { ok: true; games: LiveGame[] } | { ok: false; status: number | "network" },
): LiveStripState {
  if (result.ok) return result.games;
  if (result.status === 401 || result.status === 404 || result.status === 429) return null;
  return prev;
}

/** Parses the body of `GET /api/leagues/[id]/live`; null when it is not the expected shape. */
export function parseLiveBody(raw: unknown): LiveGame[] | null {
  if (typeof raw !== "object" || raw === null) return null;
  const games = (raw as { games?: unknown }).games;
  if (!Array.isArray(games)) return null;
  const out: LiveGame[] = [];
  for (const g of games) {
    if (typeof g !== "object" || g === null) continue;
    const r = g as Record<string, unknown>;
    const players = Array.isArray(r.players)
      ? r.players.flatMap((p) => {
          const q = p as Record<string, unknown> | null;
          return q && typeof q.profileId === "string" && typeof q.name === "string"
            ? [{ profileId: q.profileId, name: q.name, avatar: typeof q.avatar === "string" ? q.avatar : "" }]
            : [];
        })
      : [];
    const ruleset = r.ruleset as { label?: unknown; level?: unknown } | null;
    if (typeof r.gameId !== "string" || players.length === 0 || !ruleset || typeof ruleset.label !== "string") continue;
    out.push({
      gameId: r.gameId,
      startedAt: typeof r.startedAt === "string" ? r.startedAt : "",
      players,
      ruleset: { label: ruleset.label, level: ruleset.level === "expert" ? "expert" : "beginner" },
      watchers: typeof r.watchers === "number" && r.watchers > 0 ? Math.floor(r.watchers) : 0,
    });
  }
  return out;
}

/** True when the viewer sits at this table: they are playing it, so it gets no Watch key. */
export function isViewerSeated(game: LiveGame, viewerId: string): boolean {
  return game.players.some((p) => p.profileId === viewerId);
}

/** The games the viewer may watch (their own game is left out). */
export function watchableGames(games: readonly LiveGame[], viewerId: string): LiveGame[] {
  return games.filter((g) => !isViewerSeated(g, viewerId));
}

/** The watch page of a game, tagged so `rail_started` can say it came from the strip. */
export function watchHref(leagueId: string, gameId: string): string {
  return `/leagues/${leagueId}/watch/${gameId}?src=live_strip`;
}

/** Reads the watch page's `src` parameter into the anonymous `rail_started` source. */
export function railSourceOf(src: string | string[] | undefined): "live_strip" | "link" {
  return src === "live_strip" ? "live_strip" : "link";
}

/** "1 watching", "3 watching"; null at zero (the chip is hidden). */
export function watchingLabel(count: number): string | null {
  return count > 0 ? `${count} watching` : null;
}

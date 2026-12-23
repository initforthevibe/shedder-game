// League rail (spectating) caps, timings and rate limits. The ONE place the numbers live in
// TypeScript; the caps and the viewer TTL also sit in supabase/migrations/0035_league_rail.sql
// (railLimitsMigration.test.ts keeps them equal). Spec: docs/superpowers/specs/2026-11-19-league-spectating-design.md.

/** Viewers on one game at once. A full game answers members 409 `rail_full`. */
export const MAX_RAIL_VIEWERS_PER_GAME = 25;
/** Games one viewer may watch at once (two tabs, say). The third answers 409 `rail_busy`. */
export const MAX_RAIL_GAMES_PER_VIEWER = 2;
/** The spectator client's heartbeat. */
export const RAIL_HEARTBEAT_SECONDS = 20;
/** A viewer who has not been seen for this long no longer counts (and frees their place). */
export const RAIL_VIEWER_TTL_SECONDS = 60;
/** The live list refreshes this often while the tab is visible. */
export const LIVE_POLL_SECONDS = 15;
/** The "N watching" chip for players refreshes this often. */
export const WATCHERS_POLL_SECONDS = 30;

/** New viewers (a viewer row that did not exist yet) per player per 10 minutes, across all games. */
export const RAIL_OPEN_PER_10_MIN = 30;
/** The same per client address, looser because accounts are free. */
export const RAIL_OPEN_PER_ADDRESS = 120;
export const RAIL_OPEN_WINDOW_SECONDS = 600;
/**
 * Every call of GET /rail per player per minute. The client polls every 15 s as a fallback for a
 * missed push, so 4 a minute is normal; 20 leaves room for reconnects. (The spec's 30 per 10
 * minutes applies to NEW viewers only: a 15 s poll alone would already be 40 per 10 minutes.)
 */
export const RAIL_VIEW_PER_MINUTE = 20;
/** Heartbeats per player per minute (one every 20 s is 3). */
export const RAIL_HEARTBEAT_PER_MINUTE = 6;
/** Calls of the live list per player per minute (one every 15 s is 4). */
export const RAIL_LIVE_PER_MINUTE = 12;
/** Calls of the players' watcher count per player per minute (one every 30 s is 2). */
export const RAIL_WATCHERS_PER_MINUTE = 6;
/** Rail chat messages per player per 10 seconds. */
export const RAIL_CHAT_PER_10S = 10;
/** An emote on the rail reaction strip stays this long. */
export const RAIL_REACTION_MS = 3000;
/** Messages the client keeps of the rail chat (nothing is stored on the server). */
export const RAIL_CHAT_KEEP = 50;

import { levelForXp, xpForGame } from "@/lib/achievements/xp";
import type { FriendRow, HeadToHead, Suggestion } from "./types";

// Pure rules for followers and following (DEV-580). No React, no Supabase.

export const MAX_FOLLOWING = 500;
export const LIST_DEFAULT = 50;
export const LIST_MAX = 100;
export const SUGGESTION_LIMIT = 12;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export type FriendsTab = "following" | "followers";

/** The `tab` query value, or null when it is neither tab. */
export function parseTab(value: string | null | undefined): FriendsTab | null {
  return value === "following" || value === "followers" ? value : null;
}

/** The `limit` query value: default 50, whole numbers from 1 to 100, anything else the default. */
export function parseLimit(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^\d{1,4}$/.test(value)) return LIST_DEFAULT;
  const n = Number(value);
  if (n < 1) return LIST_DEFAULT;
  return Math.min(n, LIST_MAX);
}

/** The `before` cursor: a readable date, normalised to an ISO instant; null when absent or unreadable. */
export function parseBefore(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Played with: a finished game in common, or seated together in a room right now. */
export function playedWith(sharedFinishedGame: boolean, sharedRoom: boolean): boolean {
  return sharedFinishedGame || sharedRoom;
}

/** You may follow another player you have played with. Never yourself. */
export function mayFollow(viewerId: string, targetId: string, played: boolean): boolean {
  return viewerId !== targetId && played;
}

/** Who may open a profile page: yourself, a player you follow or who follows you, or a co-player. */
export function mayViewProfile(
  viewerId: string,
  targetId: string,
  rel: { iFollow: boolean; followsMe: boolean; played: boolean },
): boolean {
  return viewerId === targetId || rel.iFollow || rel.followsMe || rel.played;
}

/** True when one more follow would pass the cap. */
export function followCapReached(currentFollowing: number): boolean {
  return currentFollowing >= MAX_FOLLOWING;
}

export interface FollowEdge {
  /** The other player's id. */
  otherId: string;
  createdAt: string;
}

export interface FriendProfile {
  id: string;
  name: string | null;
  avatar: string | null;
}

/**
 * The rows of one list page, in edge order (newest first). A player without a usable name (removed)
 * is left out, so no row ever shows an id or a blank name.
 */
export function shapeFriendRows(
  edges: readonly FollowEdge[],
  profiles: ReadonlyMap<string, FriendProfile>,
  levels: ReadonlyMap<string, number>,
  iFollow: ReadonlySet<string>,
  followsMe: ReadonlySet<string>,
): FriendRow[] {
  const rows: FriendRow[] = [];
  for (const e of edges) {
    const p = profiles.get(e.otherId);
    const name = p?.name?.trim();
    if (!p || !name) continue;
    rows.push({
      id: e.otherId,
      name,
      avatar: p.avatar,
      level: levels.get(e.otherId) ?? null,
      iFollow: iFollow.has(e.otherId),
      followsMe: followsMe.has(e.otherId),
      since: e.createdAt,
    });
  }
  return rows;
}

/** The cursor for the next page: the last edge's time when the page was full, else null. */
export function nextCursor(edges: readonly FollowEdge[], limit: number): string | null {
  if (edges.length === 0 || edges.length < limit) return null;
  return edges[edges.length - 1].createdAt;
}

/** A level from a player's league points per finished game (the same XP as the account page). */
export function levelFromPoints(points: readonly number[]): number {
  return levelForXp(points.reduce((sum, p) => sum + xpForGame(p), 0));
}

/**
 * Suggestions from co-players' result rows: newest shared game first, one row per player, never
 * yourself, nobody in `excluded` (already followed) or without a profile id (removed players).
 */
export function pickSuggestions(
  rows: readonly { profileId: string | null; finishedAt: string }[],
  selfId: string,
  excluded: ReadonlySet<string>,
  limit = SUGGESTION_LIMIT,
): { id: string; lastPlayedAt: string }[] {
  const latest = new Map<string, string>();
  for (const r of rows) {
    if (!r.profileId || r.profileId === selfId || excluded.has(r.profileId)) continue;
    const seen = latest.get(r.profileId);
    if (seen === undefined || new Date(r.finishedAt).getTime() > new Date(seen).getTime()) {
      latest.set(r.profileId, r.finishedAt);
    }
  }
  return [...latest.entries()]
    .map(([id, lastPlayedAt]) => ({ id, lastPlayedAt }))
    .sort((a, b) => {
      const t = new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime();
      return t !== 0 ? t : a.id < b.id ? -1 : 1;
    })
    .slice(0, Math.max(0, limit));
}

/** Suggestions with their names: a candidate without a usable profile is dropped. */
export function withProfiles(
  picks: readonly { id: string; lastPlayedAt: string }[],
  profiles: ReadonlyMap<string, FriendProfile>,
): Suggestion[] {
  const out: Suggestion[] = [];
  for (const p of picks) {
    const prof = profiles.get(p.id);
    const name = prof?.name?.trim();
    if (!prof || !name) continue;
    out.push({ id: p.id, name, avatar: prof.avatar, lastPlayedAt: p.lastPlayedAt });
  }
  return out;
}

/** Whole-percent win rate, or null with no games. */
export function winRate(wins: number, games: number): number | null {
  if (games <= 0) return null;
  return Math.round((wins / games) * 100);
}

/**
 * You vs them over the games both finished (matched by game id). Null with no shared game. Lower
 * `position` is better (1 = winner). `leader` is who finished ahead in more shared games.
 */
export function headToHead(
  mine: readonly { gameId: string; position: number }[],
  theirs: readonly { gameId: string; position: number }[],
): HeadToHead | null {
  const theirByGame = new Map(theirs.map((r) => [r.gameId, r.position]));
  let games = 0;
  let yourWins = 0;
  let theirWins = 0;
  let aheadYou = 0;
  let aheadThem = 0;
  for (const m of mine) {
    const t = theirByGame.get(m.gameId);
    if (t === undefined) continue;
    games += 1;
    if (m.position === 1) yourWins += 1;
    if (t === 1) theirWins += 1;
    if (m.position < t) aheadYou += 1;
    else if (t < m.position) aheadThem += 1;
  }
  if (games === 0) return null;
  const leader = aheadYou > aheadThem ? "you" : aheadThem > aheadYou ? "them" : "even";
  return { games, yourWins, theirWins, aheadYou, aheadThem, leader };
}

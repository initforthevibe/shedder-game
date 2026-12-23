import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";
import { mostRecent } from "@/lib/achievements/evaluate";
import { loadAchievements } from "@/lib/achievements/load";
import { sharesRoom } from "@/lib/achievements/playerCard";
import {
  followCapReached,
  headToHead,
  levelFromPoints,
  mayFollow,
  mayViewProfile,
  nextCursor,
  pickSuggestions,
  playedWith,
  shapeFriendRows,
  winRate,
  withProfiles,
  type FollowEdge,
  type FriendProfile,
  type FriendsTab,
} from "./rules";
import { blockEdges, myBlockedIds } from "@/lib/moderation/load";
import { MAX_PROFILE_LEAGUES } from "@/lib/leagues/limits";
import { levelOf } from "@/lib/leagues/visibility";
import type { FollowCounts, FriendsPage, PlayerProfileData, ProfileLeague, Suggestion } from "./types";

// Thin Supabase calls for followers and following (DEV-580). `db` is the SERVICE client and every
// function here runs only AFTER the route has authenticated the viewer; the follows table has no
// browser access at all (migration 0025). Null / "error" means a query failed (logged).

const CHUNK = 100;
const MAX_GAMES = 5000;
const RECENT_GAMES = 200;
const LEVEL_ROWS = 20000;
const PROFILE_SELECT = "id, display_name, avatar, avatar_upload_status, avatar_upload_token, created_at";

interface ProfileRow {
  id: string;
  display_name: string | null;
  avatar: string | null;
  avatar_upload_status: string | null;
  avatar_upload_token: string | null;
  created_at: string;
}

function toFriendProfile(row: ProfileRow): FriendProfile {
  return { id: row.id, name: row.display_name, avatar: shownAvatar(row) };
}

export async function profilesByIds(db: SupabaseClient, ids: string[]): Promise<Map<string, FriendProfile> | null> {
  const map = new Map<string, FriendProfile>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const res = await db.from("profiles").select(PROFILE_SELECT).in("id", ids.slice(i, i + CHUNK));
    if (res.error) {
      console.error("follows: profiles failed", res.error);
      return null;
    }
    for (const row of (res.data ?? []) as ProfileRow[]) map.set(row.id, toFriendProfile(row));
  }
  return map;
}

export async function loadFollowCounts(db: SupabaseClient, playerId: string): Promise<FollowCounts | null> {
  const [following, followers] = await Promise.all([
    db.from("follows").select("followee_id", { count: "exact", head: true }).eq("follower_id", playerId),
    db.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", playerId),
  ]);
  if (following.error || followers.error) {
    console.error("follows: counts failed", following.error ?? followers.error);
    return null;
  }
  return { following: following.count ?? 0, followers: followers.count ?? 0 };
}

/** Both edge directions between two players; null on an error. */
export async function relation(
  db: SupabaseClient,
  viewerId: string,
  targetId: string,
): Promise<{ iFollow: boolean; followsMe: boolean } | null> {
  const res = await db
    .from("follows")
    .select("follower_id, followee_id")
    .or(
      `and(follower_id.eq.${viewerId},followee_id.eq.${targetId}),and(follower_id.eq.${targetId},followee_id.eq.${viewerId})`,
    );
  if (res.error) {
    console.error("follows: relation failed", res.error);
    return null;
  }
  const rows = (res.data ?? []) as { follower_id: string; followee_id: string }[];
  return {
    iFollow: rows.some((r) => r.follower_id === viewerId),
    followsMe: rows.some((r) => r.follower_id === targetId),
  };
}

/** True when both players have a result row in one finished game. Null on an error. */
async function sharedFinishedGame(db: SupabaseClient, a: string, b: string): Promise<boolean | null> {
  const mine = await db
    .from("game_results")
    .select("game_id")
    .eq("profile_id", a)
    .order("finished_at", { ascending: false })
    .limit(MAX_GAMES);
  if (mine.error) {
    console.error("follows: own games failed", mine.error);
    return null;
  }
  const ids = [...new Set(((mine.data ?? []) as { game_id: string }[]).map((r) => r.game_id))];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const res = await db
      .from("game_results")
      .select("game_id")
      .eq("profile_id", b)
      .in("game_id", ids.slice(i, i + CHUNK))
      .limit(1);
    if (res.error) {
      console.error("follows: shared game failed", res.error);
      return null;
    }
    if ((res.data ?? []).length > 0) return true;
  }
  return false;
}

/**
 * The played-with rule: a shared finished game (`game_results`) or seated together in a room now
 * (`room_players`). Null when a query failed.
 */
export async function playedWithPlayer(db: SupabaseClient, viewerId: string, targetId: string): Promise<boolean | null> {
  const game = await sharedFinishedGame(db, viewerId, targetId);
  if (game === null) return null;
  if (game) return true;
  const room = await sharesRoom(db, viewerId, targetId);
  if (room === null) return null;
  return playedWith(game, room);
}

export type FollowResult = "ok" | "notFound" | "limit" | "error";

/** Follow `targetId`. Idempotent. Not played with, unknown or unnamed: `notFound`. */
export async function followPlayer(db: SupabaseClient, viewerId: string, targetId: string): Promise<FollowResult> {
  if (viewerId === targetId) return "notFound";
  const profile = await db.from("profiles").select("id, display_name").eq("id", targetId).maybeSingle();
  if (profile.error) {
    console.error("follows: profile failed", profile.error);
    return "error";
  }
  if (!profile.data || !(profile.data as { display_name: string | null }).display_name?.trim()) return "notFound";

  const [played, blocks] = await Promise.all([playedWithPlayer(db, viewerId, targetId), blockEdges(db, viewerId, targetId)]);
  if (played === null || !blocks) return "error";
  if (!mayFollow(viewerId, targetId, played)) return "notFound";
  // Blocks (DEV-592): the blocked player's follow answers "ok" and writes nothing, so they learn
  // nothing; the blocker cannot follow someone they blocked (they know, so a plain 404).
  if (blocks.blockedMe) return "ok";
  if (blocks.iBlocked) return "notFound";

  const existing = await db
    .from("follows")
    .select("follower_id", { head: true, count: "exact" })
    .eq("follower_id", viewerId)
    .eq("followee_id", targetId);
  if (existing.error) {
    console.error("follows: lookup failed", existing.error);
    return "error";
  }
  if ((existing.count ?? 0) > 0) return "ok";

  const counts = await loadFollowCounts(db, viewerId);
  if (!counts) return "error";
  if (followCapReached(counts.following)) return "limit";

  const ins = await db
    .from("follows")
    .upsert({ follower_id: viewerId, followee_id: targetId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true });
  if (ins.error) {
    console.error("follows: insert failed", ins.error);
    return "error";
  }
  return "ok";
}

/** Unfollow, idempotent. Leaving is always allowed (no played-with check). */
export async function unfollowPlayer(db: SupabaseClient, viewerId: string, targetId: string): Promise<boolean> {
  const res = await db.from("follows").delete().eq("follower_id", viewerId).eq("followee_id", targetId);
  if (res.error) {
    console.error("follows: delete failed", res.error);
    return false;
  }
  return true;
}

/** One page of the viewer's own Following or Followers list, newest first. Null on an error. */
export async function loadFriendsPage(
  db: SupabaseClient,
  viewerId: string,
  tab: FriendsTab,
  limit: number,
  before: string | null,
): Promise<FriendsPage | null> {
  const mineCol = tab === "following" ? "follower_id" : "followee_id";
  const otherCol = tab === "following" ? "followee_id" : "follower_id";
  let q = db
    .from("follows")
    .select("follower_id, followee_id, created_at")
    .eq(mineCol, viewerId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (before) q = q.lt("created_at", before);
  const res = await q;
  if (res.error) {
    console.error("follows: list failed", res.error);
    return null;
  }
  const edges: FollowEdge[] = ((res.data ?? []) as Record<string, string>[]).map((r) => ({
    otherId: r[otherCol],
    createdAt: r.created_at,
  }));
  if (edges.length === 0) return { rows: [], next: null };

  const ids = edges.map((e) => e.otherId);
  const profiles = await profilesByIds(db, ids);
  if (!profiles) return null;

  // Which of these the viewer follows, and which follow the viewer.
  const [iFollowRes, followsMeRes] = await Promise.all([
    db.from("follows").select("followee_id").eq("follower_id", viewerId).in("followee_id", ids),
    db.from("follows").select("follower_id").eq("followee_id", viewerId).in("follower_id", ids),
  ]);
  if (iFollowRes.error || followsMeRes.error) {
    console.error("follows: flags failed", iFollowRes.error ?? followsMeRes.error);
    return null;
  }
  const iFollow = new Set(((iFollowRes.data ?? []) as { followee_id: string }[]).map((r) => r.followee_id));
  const followsMe = new Set(((followsMeRes.data ?? []) as { follower_id: string }[]).map((r) => r.follower_id));

  // One small metric per row (a level). A failure only leaves the metric out.
  const levels = new Map<string, number>();
  const pointsRes = await db.from("game_results").select("profile_id, points").in("profile_id", ids).limit(LEVEL_ROWS);
  if (pointsRes.error) {
    console.error("follows: levels failed", pointsRes.error);
  } else {
    const byPlayer = new Map<string, number[]>();
    for (const r of (pointsRes.data ?? []) as { profile_id: string; points: number }[]) {
      const list = byPlayer.get(r.profile_id) ?? [];
      list.push(r.points);
      byPlayer.set(r.profile_id, list);
    }
    for (const id of ids) levels.set(id, levelFromPoints(byPlayer.get(id) ?? []));
  }

  return {
    rows: shapeFriendRows(edges, profiles, levels, iFollow, followsMe),
    next: nextCursor(edges, limit),
  };
}

/** Recent co-players the viewer does not follow yet, newest first. Null on an error. */
export async function loadSuggestions(db: SupabaseClient, viewerId: string): Promise<Suggestion[] | null> {
  const mine = await db
    .from("game_results")
    .select("game_id")
    .eq("profile_id", viewerId)
    .order("finished_at", { ascending: false })
    .limit(RECENT_GAMES);
  if (mine.error) {
    console.error("follows: suggestion games failed", mine.error);
    return null;
  }
  const gameIds = [...new Set(((mine.data ?? []) as { game_id: string }[]).map((r) => r.game_id))];
  if (gameIds.length === 0) return [];

  const rows: { profileId: string | null; finishedAt: string }[] = [];
  for (let i = 0; i < gameIds.length; i += CHUNK) {
    const res = await db
      .from("game_results")
      .select("profile_id, finished_at")
      .in("game_id", gameIds.slice(i, i + CHUNK))
      .neq("profile_id", viewerId)
      .not("profile_id", "is", null);
    if (res.error) {
      console.error("follows: co-players failed", res.error);
      return null;
    }
    for (const r of (res.data ?? []) as { profile_id: string | null; finished_at: string }[]) {
      rows.push({ profileId: r.profile_id, finishedAt: r.finished_at });
    }
  }

  const followed = await db.from("follows").select("followee_id").eq("follower_id", viewerId);
  if (followed.error) {
    console.error("follows: following failed", followed.error);
    return null;
  }
  const excluded = new Set(((followed.data ?? []) as { followee_id: string }[]).map((r) => r.followee_id));
  // Players the viewer blocked are never suggested (DEV-592).
  const blockedByMe = await myBlockedIds(db, viewerId);
  if (!blockedByMe) return null;
  for (const id of blockedByMe) excluded.add(id);

  // Take a few extra so removed players do not leave the row short.
  const picks = pickSuggestions(rows, viewerId, excluded, 24);
  const profiles = await profilesByIds(db, picks.map((p) => p.id));
  if (!profiles) return null;
  return withProfiles(picks, profiles).slice(0, 12);
}

/**
 * The leagues a player shows on their profile: memberships with `show_on_profile`, newest first,
 * at most 25, name and level only. Null on an error (the page then simply omits the list).
 */
export async function loadProfileLeagues(db: SupabaseClient, profileId: string): Promise<ProfileLeague[] | null> {
  const mem = await db
    .from("league_members")
    .select("league_id, joined_at")
    .eq("profile_id", profileId)
    .eq("show_on_profile", true)
    .order("joined_at", { ascending: false })
    .limit(MAX_PROFILE_LEAGUES);
  if (mem.error) {
    console.error("follows: profile leagues failed", mem.error.code);
    return null;
  }
  const ids = ((mem.data ?? []) as { league_id: string }[]).map((m) => m.league_id);
  if (ids.length === 0) return [];
  const leagues = await db.from("leagues").select("id, name, visibility").in("id", ids);
  if (leagues.error) {
    console.error("follows: profile leagues failed", leagues.error.code);
    return null;
  }
  const byId = new Map(((leagues.data ?? []) as { id: string; name: string; visibility: string }[]).map((l) => [l.id, l]));
  return ids.flatMap((id) => {
    const l = byId.get(id);
    return l ? [{ id: l.id, name: l.name, level: levelOf(l.visibility) }] : [];
  });
}

export type PlayerProfileResult =
  | { status: "ok"; profile: PlayerProfileData }
  | { status: "notFound" }
  | { status: "error" };

/**
 * The data of `/players/[id]`, after the caller authenticated `viewerId`. Not allowed, unknown and
 * unnamed all give `notFound` (the same answer, so accounts are not revealed). The viewer's own id
 * is allowed (the page redirects before asking).
 */
export async function loadPlayerProfile(db: SupabaseClient, viewerId: string, targetId: string): Promise<PlayerProfileResult> {
  const rel = viewerId === targetId ? { iFollow: false, followsMe: false } : await relation(db, viewerId, targetId);
  if (!rel) return { status: "error" };
  let played = false;
  if (viewerId !== targetId && !rel.iFollow && !rel.followsMe) {
    const p = await playedWithPlayer(db, viewerId, targetId);
    if (p === null) return { status: "error" };
    played = p;
  }
  if (!mayViewProfile(viewerId, targetId, { ...rel, played })) return { status: "notFound" };

  const profileRes = await db.from("profiles").select(PROFILE_SELECT).eq("id", targetId).maybeSingle();
  if (profileRes.error) {
    console.error("follows: profile failed", profileRes.error);
    return { status: "error" };
  }
  const row = profileRes.data as ProfileRow | null;
  const name = row?.display_name?.trim();
  if (!row || !name) return { status: "notFound" };

  const [counts, data, leagues] = await Promise.all([
    loadFollowCounts(db, targetId),
    loadAchievements(db, targetId),
    loadProfileLeagues(db, targetId),
  ]);
  if (!counts || !data) return { status: "error" };

  let vsYou = null;
  if (viewerId !== targetId) {
    const [mine, theirs] = await Promise.all([
      db.from("game_results").select("game_id, position").eq("profile_id", viewerId).limit(MAX_GAMES),
      db.from("game_results").select("game_id, position").eq("profile_id", targetId).limit(MAX_GAMES),
    ]);
    if (mine.error || theirs.error) {
      console.error("follows: head to head failed", mine.error ?? theirs.error);
      return { status: "error" };
    }
    const toRows = (d: unknown) => ((d ?? []) as { game_id: string; position: number }[]).map((r) => ({ gameId: r.game_id, position: r.position }));
    vsYou = headToHead(toRows(mine.data), toRows(theirs.data));
  }

  return {
    status: "ok",
    profile: {
      id: targetId,
      name,
      avatar: shownAvatar(row),
      memberSince: row.created_at,
      iFollow: rel.iFollow,
      followsMe: rel.followsMe,
      counts,
      stats: {
        games: data.games,
        wins: data.wins,
        winRate: winRate(data.wins, data.games),
        shitheads: data.shitheadCount,
        level: data.level,
        winStreak: { current: data.winStreak.current, best: data.winStreak.best },
        dayStreak: { current: data.dayStreak.current, best: data.dayStreak.best },
      },
      achievements: mostRecent(data.achievements, 50).map((a) => ({
        id: a.id,
        name: a.name,
        earnedAt: a.earnedAt,
        count: a.count,
      })),
      awards: data.awards,
      vsYou,
      // A failed read only leaves the list out.
      ...(leagues ? { leagues } : {}),
    },
  };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { isAvatarKey } from "@/lib/avatars";
import { buildAchievements, type AchievementsData } from "./evaluate";
import { countQualifiedInvitees } from "./invites";
import type { PoolResult } from "./months";
import { loadStoredRows } from "@/lib/journey/progressData";
import { starsOf } from "@/lib/journey/serverRules";

const CHUNK = 100;
/** A hard stop so one very active account cannot make the account page slow. */
const MAX_GAMES = 5000;
const MAX_INVITEES = 500;

interface Row {
  game_id: string;
  profile_id: string | null;
  position: number;
  points: number;
  was_shithead: boolean;
  finished_at: string;
}

const COLUMNS = "game_id, profile_id, position, points, was_shithead, finished_at";

function toPool(row: Row): PoolResult {
  return {
    gameId: row.game_id,
    profileId: row.profile_id,
    position: row.position,
    points: row.points,
    wasShithead: row.was_shithead,
    finishedAt: row.finished_at,
  };
}

/**
 * The player's achievements, XP and streaks. `db` is the service client and `userId` the id of
 * the session user, checked by the caller: only this player's own results and the rows of the games
 * they were in are read, and only aggregates leave this function (no other player's id is returned).
 * Null when a query fails (the section hides, the page stays up).
 */
export async function loadAchievements(
  db: SupabaseClient,
  userId: string,
  now: Date = new Date(),
): Promise<AchievementsData | null> {
  const mineRes = await db
    .from("game_results")
    .select(COLUMNS)
    .eq("profile_id", userId)
    .order("finished_at", { ascending: false })
    .limit(MAX_GAMES);
  if (mineRes.error) {
    console.error("achievements: own results failed", mineRes.error);
    return null;
  }
  const mine = (mineRes.data ?? []) as Row[];

  const gameIds = [...new Set(mine.map((r) => r.game_id))];
  const pool: PoolResult[] = mine.map(toPool);
  for (let i = 0; i < gameIds.length; i += CHUNK) {
    const res = await db
      .from("game_results")
      .select(COLUMNS)
      .in("game_id", gameIds.slice(i, i + CHUNK))
      .neq("profile_id", userId);
    if (res.error) {
      console.error("achievements: table results failed", res.error);
      return null;
    }
    pool.push(...((res.data ?? []) as Row[]).map(toPool));
  }

  const profileRes = await db.from("profiles").select("avatar, onboarded_at").eq("id", userId).single();
  if (profileRes.error) {
    console.error("achievements: profile failed", profileRes.error);
    return null;
  }
  const profile = profileRes.data as { avatar: string | null; onboarded_at: string | null };

  const { count: qualified, reachedAt: qualifiedAt } = await loadQualifiedInvitees(db, userId);

  // DEV-595: the journey badges, from the account's stored progress (service client, this player's own
  // rows). A failed read (or migration 0033 not applied yet) leaves them out; the rest still shows.
  const journeyRows = await loadStoredRows(db, userId);
  const journey = journeyRows
    ? { progress: starsOf(journeyRows.stored), firstWonAt: journeyRows.firstWonAt, updatedAt: journeyRows.updatedAt }
    : undefined;

  return buildAchievements(
    pool,
    userId,
    { avatarPicked: isAvatarKey(profile.avatar ?? ""), onboarded: profile.onboarded_at !== null, onboardedAt: profile.onboarded_at },
    now,
    qualified,
    qualifiedAt,
    journey,
  );
}

/**
 * DEV-571: invitees (rows of profile_invites naming `userId` as inviter, whatever way the credit was
 * given: room host, league admin or a referral link) who finished onboarding and played at least one
 * game. The one counting rule for the "Invite 2 friends" achievement and the referral line (DEV-589).
 * Only the count and the time leave. `db` is the service client; the caller has checked `userId`.
 */
export async function loadQualifiedInvitees(
  db: SupabaseClient,
  userId: string,
): Promise<{ count: number; reachedAt: string | null }> {
  let qualified = 0;
  let qualifiedAt: string | null = null;
  const invitedRes = await db
    .from("profile_invites")
    .select("invitee_id")
    .eq("inviter_id", userId)
    .limit(MAX_INVITEES);
  const inviteesRes = invitedRes.error || !invitedRes.data?.length
    ? { data: [] as { id: string; onboarded_at: string | null }[], error: invitedRes.error }
    : await db
        .from("profiles")
        .select("id, onboarded_at")
        .in("id", invitedRes.data.map((r: { invitee_id: string }) => r.invitee_id))
        .not("onboarded_at", "is", null);
  if (inviteesRes.error) {
    console.error("achievements: invitees failed", inviteesRes.error);
  } else {
    const invitees = (inviteesRes.data ?? []) as { id: string; onboarded_at: string | null }[];
    const results: { profileId: string | null; finishedAt: string }[] = [];
    for (let i = 0; i < invitees.length; i += CHUNK) {
      const res = await db
        .from("game_results")
        .select("profile_id, finished_at")
        .in("profile_id", invitees.slice(i, i + CHUNK).map((p) => p.id));
      if (res.error) {
        console.error("achievements: invitee results failed", res.error);
        results.length = 0;
        break;
      }
      for (const r of (res.data ?? []) as { profile_id: string | null; finished_at: string }[]) {
        results.push({ profileId: r.profile_id, finishedAt: r.finished_at });
      }
    }
    const q = countQualifiedInvitees(
      invitees.map((p) => ({ id: p.id, onboardedAt: p.onboarded_at })),
      results,
    );
    qualified = q.count;
    qualifiedAt = q.reachedAt;
  }
  return { count: qualified, reachedAt: qualifiedAt };
}

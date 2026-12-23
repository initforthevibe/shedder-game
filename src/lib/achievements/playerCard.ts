import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";
import { loadAchievements } from "./load";
import { mostRecent, type AchievementsData } from "./evaluate";

/** How many achievements the card shows. */
export const CARD_ACHIEVEMENTS = 3;

/**
 * What the table's profile popup shows about a player (DEV-578). Nothing else leaves the server:
 * no email, no ids of other players, no results.
 */
export interface PlayerCard {
  name: string;
  /** The picture value `Avatar` draws (an approved upload, a character key or a legacy symbol). */
  avatar: string | null;
  /** profiles.created_at, an ISO instant. */
  memberSince: string;
  gamesPlayed: number;
  achievements: { id: string; title: string; earnedAt: string | null }[];
  /** DEV-580: this is the viewer's own card (no Follow key). Set by `loadPlayerCard`. */
  self?: boolean;
  /** DEV-580: the viewer follows this player. Set by `loadPlayerCard`; absent on the viewer's own card. */
  iFollow?: boolean;
}

export interface CardProfileRow {
  id: string;
  display_name: string | null;
  avatar: string | null;
  avatar_upload_status: string | null;
  avatar_upload_token: string | null;
  created_at: string;
}

/** Who may be looked up: yourself, or a player seated in a room you are seated in. Pure. */
export function mayLookUp(viewerId: string, targetId: string, sharesRoom: boolean): boolean {
  return viewerId === targetId || sharesRoom;
}

/** The card from a profile row and the player's evaluated achievements. Pure. */
export function buildPlayerCard(profile: CardProfileRow, data: AchievementsData): PlayerCard | null {
  const name = profile.display_name?.trim();
  if (!name) return null; // no usable name: treated like a removed player
  return {
    name,
    avatar: shownAvatar(profile),
    memberSince: profile.created_at,
    gamesPlayed: data.games,
    achievements: mostRecent(data.achievements, CARD_ACHIEVEMENTS).map((a) => ({
      id: a.id,
      title: a.name,
      earnedAt: a.earnedAt,
    })),
  };
}

const SELECT = "id, display_name, avatar, avatar_upload_status, avatar_upload_token, created_at";

/** True when `viewerId` and `targetId` are both seated in one room right now (room_players); null when a query failed. */
export async function sharesRoom(db: SupabaseClient, viewerId: string, targetId: string): Promise<boolean | null> {
  const mine = await db.from("room_players").select("room_id").eq("profile_id", viewerId).limit(200);
  if (mine.error) {
    console.error("player card: rooms failed", mine.error);
    return null;
  }
  const roomIds = (mine.data ?? []).map((r: { room_id: string }) => r.room_id);
  if (roomIds.length === 0) return false;
  const theirs = await db
    .from("room_players")
    .select("room_id")
    .eq("profile_id", targetId)
    .in("room_id", roomIds)
    .limit(1);
  if (theirs.error) {
    console.error("player card: shared room failed", theirs.error);
    return null;
  }
  return (theirs.data ?? []).length > 0;
}

export type PlayerCardResult =
  | { status: "ok"; card: PlayerCard }
  | { status: "notFound" }
  | { status: "error" };

/**
 * The card for `targetId`, after the caller has authenticated `viewerId`. `db` is the service
 * client. Not allowed, no profile and an unnamed profile all give `notFound`, so the route cannot
 * be used to find out which accounts exist.
 */
export async function loadPlayerCard(db: SupabaseClient, viewerId: string, targetId: string): Promise<PlayerCardResult> {
  const shared = viewerId === targetId ? true : await sharesRoom(db, viewerId, targetId);
  if (shared === null) return { status: "error" };
  if (!mayLookUp(viewerId, targetId, shared)) return { status: "notFound" };

  const profileRes = await db.from("profiles").select(SELECT).eq("id", targetId).maybeSingle();
  if (profileRes.error) {
    console.error("player card: profile failed", profileRes.error);
    return { status: "error" };
  }
  if (!profileRes.data) return { status: "notFound" };
  const profile = profileRes.data as CardProfileRow;

  const data = await loadAchievements(db, targetId);
  if (!data) return { status: "error" };
  const card = buildPlayerCard(profile, data);
  if (!card) return { status: "notFound" };
  if (viewerId === targetId) return { status: "ok", card: { ...card, self: true } };

  // DEV-580: whether the viewer follows them (the popup's Follow key). A failure leaves it "not following".
  const edge = await db
    .from("follows")
    .select("follower_id", { head: true, count: "exact" })
    .eq("follower_id", viewerId)
    .eq("followee_id", targetId);
  if (edge.error) console.error("player card: follow state failed", edge.error);
  return { status: "ok", card: { ...card, self: false, iFollow: !edge.error && (edge.count ?? 0) > 0 } };
}

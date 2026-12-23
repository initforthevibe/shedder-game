import type { SupabaseClient } from "@supabase/supabase-js";
import { playedWithPlayer, profilesByIds, relation } from "@/lib/follows/load";
import {
  DEDUPE_HOURS,
  blockCapReached,
  blockRelation,
  maySeeToBlock,
  sharedRailRoom,
  type ReportInput,
  type ReportKind,
  type ReportReason,
  type ReportStatus,
} from "./rules";

// Thin Supabase calls for report and block (DEV-592). `db` is the SERVICE client and every function
// runs only AFTER the route authenticated the caller; player_blocks and player_reports have no
// browser access at all (migration 0032). Logs carry an error code only, never an id or a name.

const MAX_REPORT_ROWS = 100;

/** Both block directions between two players. Null on an error. */
export async function blockEdges(
  db: SupabaseClient,
  viewerId: string,
  targetId: string,
): Promise<{ iBlocked: boolean; blockedMe: boolean } | null> {
  const res = await db
    .from("player_blocks")
    .select("blocker_id, blocked_id")
    .or(
      `and(blocker_id.eq.${viewerId},blocked_id.eq.${targetId}),and(blocker_id.eq.${targetId},blocked_id.eq.${viewerId})`,
    );
  if (res.error) {
    console.error("moderation: block edges failed", res.error.code);
    return null;
  }
  return blockRelation((res.data ?? []) as { blocker_id: string; blocked_id: string }[], viewerId, targetId);
}

/** The ids the viewer has blocked. Null on an error. */
export async function myBlockedIds(db: SupabaseClient, viewerId: string): Promise<Set<string> | null> {
  const res = await db.from("player_blocks").select("blocked_id").eq("blocker_id", viewerId);
  if (res.error) {
    console.error("moderation: blocked ids failed", res.error.code);
    return null;
  }
  return new Set(((res.data ?? []) as { blocked_id: string }[]).map((r) => r.blocked_id));
}

export interface BlockedPlayer {
  id: string;
  name: string;
  avatar: string | null;
  since: string;
}

/** The viewer's own block list, newest first, with names and pictures. Null on an error. */
export async function listBlocks(db: SupabaseClient, viewerId: string): Promise<BlockedPlayer[] | null> {
  const res = await db
    .from("player_blocks")
    .select("blocked_id, created_at")
    .eq("blocker_id", viewerId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (res.error) {
    console.error("moderation: list blocks failed", res.error.code);
    return null;
  }
  const rows = (res.data ?? []) as { blocked_id: string; created_at: string }[];
  const profiles = await profilesByIds(
    db,
    rows.map((r) => r.blocked_id),
  );
  if (!profiles) return null;
  return rows.map((r) => {
    const p = profiles.get(r.blocked_id);
    return { id: r.blocked_id, name: p?.name?.trim() || "Removed player", avatar: p?.avatar ?? null, since: r.created_at };
  });
}

export type BlockResult = "ok" | "limit" | "error";

/**
 * Block `targetId`. Anything but a visible, existing player (yourself, an unknown id, a stranger)
 * answers "ok" and writes nothing, so the answer is no existence oracle. The cap check comes first
 * and looks only at the caller's own list, so it says nothing about the target either.
 */
export async function blockPlayer(db: SupabaseClient, viewerId: string, targetId: string): Promise<BlockResult> {
  const mine = await db.from("player_blocks").select("blocked_id").eq("blocker_id", viewerId);
  if (mine.error) {
    console.error("moderation: own blocks failed", mine.error.code);
    return "error";
  }
  const have = (mine.data ?? []) as { blocked_id: string }[];
  const already = have.some((r) => r.blocked_id === targetId);
  if (!already && blockCapReached(have.length)) return "limit";

  if (viewerId === targetId) return "ok";
  const profile = await db.from("profiles").select("id").eq("id", targetId).maybeSingle();
  if (profile.error) {
    console.error("moderation: profile failed", profile.error.code);
    return "error";
  }
  const [rel, played] = await Promise.all([relation(db, viewerId, targetId), playedWithPlayer(db, viewerId, targetId)]);
  if (!rel || played === null) return "error";
  if (!profile.data || !maySeeToBlock(viewerId, targetId, { ...rel, played })) return "ok";
  if (already) return "ok";

  const ins = await db
    .from("player_blocks")
    .upsert({ blocker_id: viewerId, blocked_id: targetId }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true });
  if (ins.error) {
    console.error("moderation: block insert failed", ins.error.code);
    return "error";
  }
  return (await clearTies(db, viewerId, targetId)) ? "ok" : "error";
}

/**
 * What a block removes: a follow in either direction, pending league invitations between the two
 * (either way) and the inviter marks that go with them. Idempotent.
 */
export async function clearTies(db: SupabaseClient, a: string, b: string): Promise<boolean> {
  const pair = (x: string, y: string, left: string, right: string) =>
    `and(${left}.eq.${x},${right}.eq.${y}),and(${left}.eq.${y},${right}.eq.${x})`;
  const follows = await db.from("follows").delete().or(pair(a, b, "follower_id", "followee_id"));
  const invites = await db.from("league_invites").delete().eq("status", "pending").or(pair(a, b, "inviter_id", "invitee_id"));
  const marks = await db.from("league_invite_marks").delete().or(pair(a, b, "inviter_id", "invitee_id"));
  const failed = follows.error ?? invites.error ?? marks.error;
  if (failed) {
    console.error("moderation: clear ties failed", failed.code);
    return false;
  }
  return true;
}

/** Unblock, idempotent. */
export async function unblockPlayer(db: SupabaseClient, viewerId: string, targetId: string): Promise<boolean> {
  const res = await db.from("player_blocks").delete().eq("blocker_id", viewerId).eq("blocked_id", targetId);
  if (res.error) {
    console.error("moderation: unblock failed", res.error.code);
    return false;
  }
  return true;
}

// --- reports --------------------------------------------------------------------------------

/**
 * File a report. Always "ok" for a well-formed one, whether or not the target exists, is yourself, or
 * the report is a duplicate of one from the last 24 hours with the same reason: no oracle, no second
 * row. A chat report keeps its room and message text only when both players sit in that room.
 */
export async function createReport(db: SupabaseClient, reporterId: string, input: ReportInput, now = new Date()): Promise<"ok" | "error"> {
  if (reporterId === input.reportedId) return "ok";
  const profile = await db.from("profiles").select("id").eq("id", input.reportedId).maybeSingle();
  if (profile.error) {
    console.error("moderation: report profile failed", profile.error.code);
    return "error";
  }
  if (!profile.data) return "ok";

  const cutoff = new Date(now.getTime() - DEDUPE_HOURS * 3600_000).toISOString();
  const recent = await db
    .from("player_reports")
    .select("id", { count: "exact", head: true })
    .eq("reporter_id", reporterId)
    .eq("reported_id", input.reportedId)
    .eq("reason", input.reason)
    .gte("created_at", cutoff);
  if (recent.error) {
    console.error("moderation: report dedupe failed", recent.error.code);
    return "error";
  }
  if ((recent.count ?? 0) > 0) return "ok";

  let roomId: string | null = null;
  let messageText: string | null = null;
  if (input.kind === "chat" && input.roomId) {
    const seated = await db
      .from("room_players")
      .select("profile_id")
      .eq("room_id", input.roomId)
      .in("profile_id", [reporterId, input.reportedId]);
    if (seated.error) {
      console.error("moderation: report room failed", seated.error.code);
      return "error";
    }
    if (((seated.data ?? []) as unknown[]).length === 2) {
      roomId = input.roomId;
      messageText = input.messageText;
    } else if (await sharedLeagueRoom(db, input.roomId, reporterId, input.reportedId)) {
      // Rail chat (spec 2.5): a spectator and a player are not both seated, but both belong to the
      // room's league. Same unverifiable claim as before; the answer to the reporter is unchanged.
      roomId = input.roomId;
      messageText = input.messageText;
    }
  }

  const ins = await db.from("player_reports").insert({
    reporter_id: reporterId,
    reported_id: input.reportedId,
    kind: input.kind,
    reason: input.reason,
    note: input.note,
    room_id: roomId,
    message_text: messageText,
  });
  if (ins.error) {
    console.error("moderation: report insert failed", ins.error.code);
    return "error";
  }
  return "ok";
}

/**
 * True when the room belongs to a league and both players are members of it, or both may take part in
 * its rail chat (`rail_access`). A failed read counts as
 * "not shared" (the report is still filed, just without the room and the text), so nothing here can
 * turn into an error that depends on the room or the players.
 */
async function sharedLeagueRoom(db: SupabaseClient, roomId: string, a: string, b: string): Promise<boolean> {
  const room = await db.from("rooms").select("league_id").eq("id", roomId).maybeSingle();
  const leagueId = (room.data as { league_id?: string | null } | null)?.league_id;
  if (room.error || !leagueId) return false;
  const members = await db.from("league_members").select("profile_id").eq("league_id", leagueId).in("profile_id", [a, b]);
  if (!members.error && sharedRailRoom(((members.data ?? []) as { profile_id: string }[]).map((m) => m.profile_id), a, b)) {
    return true;
  }
  // Privacy tiers (migration 0036): an outsider of a confirmed Public league takes part in rail chat
  // without being a member. Both parties must pass the rail rule for chat (seated, member, or such an
  // outsider). The old both-members rule above stays, so reports about a finished game keep their context.
  if (a === b) return false;
  const [ra, rb] = await Promise.all([
    db.rpc("rail_access", { p_room: roomId, p_uid: a, p_chat: true }),
    db.rpc("rail_access", { p_room: roomId, p_uid: b, p_chat: true }),
  ]);
  return !ra.error && !rb.error && ra.data === true && rb.data === true;
}

export interface OpenReport {
  id: string;
  kind: ReportKind;
  reason: ReportReason;
  note: string | null;
  messageText: string | null;
  roomId: string | null;
  createdAt: string;
  reporter: { id: string; name: string };
  reported: { id: string; name: string; avatar: string | null };
}

/** Open reports, oldest first. For the moderation page only (the page checked the moderator). */
export async function loadOpenReports(db: SupabaseClient): Promise<OpenReport[] | null> {
  const res = await db
    .from("player_reports")
    .select("id, reporter_id, reported_id, kind, reason, note, room_id, message_text, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(MAX_REPORT_ROWS);
  if (res.error) {
    console.error("moderation: reports failed", res.error.code);
    return null;
  }
  const rows = (res.data ?? []) as {
    id: string;
    reporter_id: string;
    reported_id: string;
    kind: ReportKind;
    reason: ReportReason;
    note: string | null;
    room_id: string | null;
    message_text: string | null;
    created_at: string;
  }[];
  const profiles = await profilesByIds(db, [...new Set(rows.flatMap((r) => [r.reporter_id, r.reported_id]))]);
  if (!profiles) return null;
  return rows.map((r) => {
    const rep = profiles.get(r.reporter_id);
    const tgt = profiles.get(r.reported_id);
    return {
      id: r.id,
      kind: r.kind,
      reason: r.reason,
      note: r.note,
      messageText: r.message_text,
      roomId: r.room_id,
      createdAt: r.created_at,
      reporter: { id: r.reporter_id, name: rep?.name?.trim() || "Removed player" },
      reported: { id: r.reported_id, name: tgt?.name?.trim() || "Removed player", avatar: tgt?.avatar ?? null },
    };
  });
}

/** Close an open report as handled or dismissed. False on an error; a report already closed is fine. */
export async function setReportStatus(db: SupabaseClient, reportId: string, status: Exclude<ReportStatus, "open">): Promise<boolean> {
  const res = await db.from("player_reports").update({ status }).eq("id", reportId).eq("status", "open");
  if (res.error) {
    console.error("moderation: set status failed", res.error.code);
    return false;
  }
  return true;
}

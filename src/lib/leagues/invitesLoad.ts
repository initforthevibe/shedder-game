import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";
import { playedWithPlayer, profilesByIds, relation } from "@/lib/follows/load";
import { isMember } from "@/lib/game/leagues";
import { randomUUID } from "node:crypto";
import { blockEdges, myBlockedIds } from "@/lib/moderation/load";
import { excludeBlocked } from "@/lib/moderation/rules";
import { recordInviter } from "@/lib/invites/recordInviter";
import {
  capErrorOf,
  inviteCutoff,
  inviteExpired,
  exemptFromInviteeCap,
  chipFor,
  cooldownInvites,
  mayInvite,
  withdrawAction,
  pairPendingCount,
  pickInvitable,
  shapeInvitable,
  shapeInvitations,
  visibleInviteRows,
  type Candidate,
  type ExistingInvite,
  type InvitableRow,
  type InvitationRow,
  type InviteStatus,
} from "./invites";
import { escapeLike, pickMatches, type FoundPlayer, type NameMatch } from "./findPlayer";
import { insertLeagueMember, type JoinOutcome } from "./join";
import { MAX_PENDING_INVITES_PER_LEAGUE } from "./limits";
import { levelOf } from "./visibility";

// Thin Supabase calls for league invitations (DEV-585). `db` is the SERVICE client and every
// function runs only AFTER the route authenticated the viewer; league_invites has no browser access
// (migration 0026). "error" or null means a query failed (logged). The rules are in invites.ts.

const RECENT_GAMES = 200;
const CHUNK = 100;
export const INVITABLE_LIMIT = 100;
export const INVITATIONS_LIMIT = 50;

async function memberIds(db: SupabaseClient, leagueId: string): Promise<Set<string> | null> {
  const res = await db.from("league_members").select("profile_id").eq("league_id", leagueId);
  if (res.error) {
    console.error("league invites: members failed", res.error);
    return null;
  }
  return new Set(((res.data ?? []) as { profile_id: string }[]).map((r) => r.profile_id));
}

/**
 * The league's pending (unexpired) invitations. `visibleOnly` drops the ones made by email
 * (DEV-587): anything the INVITER sees or is excluded by must use it; only league-level totals use all.
 */
async function pendingInvites(
  db: SupabaseClient,
  leagueId: string,
  now: Date,
  visibleOnly: boolean,
): Promise<{ id: string; invitee_id: string }[] | null> {
  const res = await db
    .from("league_invites")
    .select("id, invitee_id, via_email")
    .eq("league_id", leagueId)
    .eq("status", "pending")
    .gte("created_at", inviteCutoff(now));
  if (res.error) {
    console.error("league invites: pending failed", res.error);
    return null;
  }
  const rows = ((res.data ?? []) as { id: string; invitee_id: string; via_email: boolean | null }[]).map((r) => ({
    id: r.id,
    invitee_id: r.invitee_id,
    viaEmail: r.via_email === true,
  }));
  return (visibleOnly ? visibleInviteRows(rows) : rows).map((r) => ({ id: r.id, invitee_id: r.invitee_id }));
}

/** The viewer's marks in a league: invitee id to mark id (DEV-587, round 4). Null on an error. */
async function viewerMarks(db: SupabaseClient, leagueId: string, viewerId: string): Promise<Map<string, string> | null> {
  const res = await db
    .from("league_invite_marks")
    .select("id, invitee_id")
    .eq("league_id", leagueId)
    .eq("inviter_id", viewerId);
  if (res.error) {
    console.error("league invites: marks failed", res.error.code);
    return null;
  }
  return new Map(((res.data ?? []) as { id: string; invitee_id: string }[]).map((r) => [r.invitee_id, r.id]));
}

/**
 * The viewer's chips in a league: invitee id to the viewer's MARK id (pure rule `chipFor`: a mark AND a
 * live pending row, whoever made it). Null on an error.
 */
async function viewerChips(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
  now: Date,
): Promise<Map<string, string> | null> {
  const [res, marks] = await Promise.all([
    db
      .from("league_invites")
      .select("invitee_id")
      .eq("league_id", leagueId)
      .eq("status", "pending")
      .gte("created_at", inviteCutoff(now)),
    viewerMarks(db, leagueId, viewerId),
  ]);
  if (res.error || !marks) {
    if (res.error) console.error("league invites: chips failed", res.error.code);
    return null;
  }
  return chipFor(marks, ((res.data ?? []) as { invitee_id: string }[]).map((r) => r.invitee_id));
}

/**
 * The viewer's mark for a by-id invite: an existing one is reused (same id), otherwise a new one is
 * made. Returns its id, or null on an error.
 */
async function ensureMark(db: SupabaseClient, leagueId: string, viewerId: string, inviteeId: string): Promise<string | null> {
  const find = () =>
    db
      .from("league_invite_marks")
      .select("id")
      .eq("league_id", leagueId)
      .eq("inviter_id", viewerId)
      .eq("invitee_id", inviteeId)
      .maybeSingle();
  const have = await find();
  if (have.error) {
    console.error("league invites: mark lookup failed", have.error.code);
    return null;
  }
  if (have.data) return (have.data as { id: string }).id;
  const ins = await db
    .from("league_invite_marks")
    .insert({ league_id: leagueId, inviter_id: viewerId, invitee_id: inviteeId })
    .select("id")
    .single();
  if (!ins.error) return (ins.data as { id: string }).id;
  if (ins.error.code === "23505") {
    const again = await find();
    if (!again.error && again.data) return (again.data as { id: string }).id;
  }
  console.error("league invites: mark failed", ins.error.code);
  return null;
}

/**
 * Every mark for an invitee in a league. Done whenever a row is created, revived or withdrawn: a mark
 * only belongs to the row it was written for, so none outlives it into a later row.
 */
async function clearMarks(db: SupabaseClient, leagueId: string, inviteeId: string): Promise<boolean> {
  const res = await db.from("league_invite_marks").delete().eq("league_id", leagueId).eq("invitee_id", inviteeId);
  if (res.error) {
    console.error("league invites: clear marks failed", res.error.code);
    return false;
  }
  return true;
}

/** Friends with the time of the newest interaction: follows both ways and recent co-players. */
async function friendCandidates(db: SupabaseClient, viewerId: string): Promise<Candidate[] | null> {
  const [following, followers, mine] = await Promise.all([
    db.from("follows").select("followee_id, created_at").eq("follower_id", viewerId),
    db.from("follows").select("follower_id, created_at").eq("followee_id", viewerId),
    db
      .from("game_results")
      .select("game_id")
      .eq("profile_id", viewerId)
      .order("finished_at", { ascending: false })
      .limit(RECENT_GAMES),
  ]);
  if (following.error || followers.error || mine.error) {
    console.error("league invites: friends failed", following.error ?? followers.error ?? mine.error);
    return null;
  }
  const out: Candidate[] = [];
  for (const r of (following.data ?? []) as { followee_id: string; created_at: string }[]) {
    out.push({ id: r.followee_id, at: r.created_at });
  }
  for (const r of (followers.data ?? []) as { follower_id: string; created_at: string }[]) {
    out.push({ id: r.follower_id, at: r.created_at });
  }
  const gameIds = [...new Set(((mine.data ?? []) as { game_id: string }[]).map((r) => r.game_id))];
  for (let i = 0; i < gameIds.length; i += CHUNK) {
    const res = await db
      .from("game_results")
      .select("profile_id, finished_at")
      .in("game_id", gameIds.slice(i, i + CHUNK))
      .neq("profile_id", viewerId)
      .not("profile_id", "is", null);
    if (res.error) {
      console.error("league invites: co-players failed", res.error);
      return null;
    }
    for (const r of (res.data ?? []) as { profile_id: string; finished_at: string }[]) {
      out.push({ id: r.profile_id, at: r.finished_at });
    }
  }
  return out;
}

export interface InvitableData {
  rows: InvitableRow[];
  memberCount: number;
}

/** The invite panel's data for a MEMBER (the route checks membership first). Null on an error. */
export async function loadInvitable(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
): Promise<InvitableData | null> {
  const [members, chips, candidates, blockedByMe] = await Promise.all([
    memberIds(db, leagueId),
    viewerChips(db, leagueId, viewerId, new Date()),
    friendCandidates(db, viewerId),
    myBlockedIds(db, viewerId),
  ]);
  if (!members || !chips || !candidates || !blockedByMe) return null;
  const picks = excludeBlocked(pickInvitable(candidates, viewerId, members, INVITABLE_LIMIT + 20), blockedByMe);
  const profiles = await profilesByIds(db, picks.map((p) => p.id));
  if (!profiles) return null;
  const rows = shapeInvitable(picks, profiles, chips).slice(0, INVITABLE_LIMIT);
  return { rows, memberCount: members.size };
}

export type InviteResult =
  | { status: "ok"; inviteId: string }
  | { status: "notFound" | "full" | "pendingCap" | "error" };

/**
 * Invite `inviteeId` to a league the viewer is a member of (DEV-586: any player, not only friends).
 * EVERY read runs whatever the answer is, and the league-level answers come first in `mayInvite`, so
 * the by-email route gives the same response and about the same cost for an unknown address (a
 * random id that matches nothing) as for a real one. Only the final write differs.
 */
export async function invitePlayer(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
  inviteeId: string,
  opts: { viaEmail?: boolean; now?: Date } = {},
): Promise<InviteResult> {
  const viaEmail = opts.viaEmail === true;
  const now = opts.now ?? new Date();
  const cutoff = inviteCutoff(now);
  const [inviterIsMember, profile, members, pendingAll, pending, existingRes, counted, pairRes, rel, played, blocks] = await Promise.all([
    isMember(db, leagueId, viewerId),
    db.from("profiles").select("id, display_name").eq("id", inviteeId).maybeSingle(),
    memberIds(db, leagueId),
    pendingInvites(db, leagueId, now, false),
    // The league-level answer an inviter can observe counts VISIBLE invites only: a hidden email invite
    // must never change it (it would reveal that an address has an account).
    pendingInvites(db, leagueId, now, true),
    db
      .from("league_invites")
      .select("id, status, responded_at, created_at, via_email, counts_toward_cap")
      .eq("league_id", leagueId)
      .eq("invitee_id", inviteeId)
      .maybeSingle(),
    // Pending invitations that count toward the invitee's cap (friend invites and expired ones do not).
    db
      .from("league_invites")
      .select("id", { count: "exact", head: true })
      .eq("invitee_id", inviteeId)
      .eq("status", "pending")
      .eq("counts_toward_cap", true)
      .gte("created_at", cutoff),
    // This inviter's pending invitations on this invitee, for the per-pair limit.
    db
      .from("league_invites")
      .select("id, via_email")
      .eq("invitee_id", inviteeId)
      .eq("inviter_id", viewerId)
      .eq("status", "pending")
      .gte("created_at", cutoff),
    // The friend check runs for every call, an unknown address (random id) included, so the reads match.
    relation(db, viewerId, inviteeId),
    playedWithPlayer(db, viewerId, inviteeId),
    // Blocks (DEV-592): read for every call too, so the cost does not depend on the answer.
    blockEdges(db, viewerId, inviteeId),
  ]);
  if (profile.error || existingRes.error || counted.error || pairRes.error) {
    console.error(
      "league invites: lookup failed",
      profile.error ?? existingRes.error ?? counted.error ?? pairRes.error,
    );
    return { status: "error" };
  }
  if (!members || !pendingAll || !pending || !rel || played === null || !blocks) return { status: "error" };

  const named = !!(profile.data as { display_name: string | null } | null)?.display_name?.trim();
  const row = existingRes.data as {
    id: string;
    status: InviteStatus;
    responded_at: string | null;
    created_at: string;
    via_email: boolean | null;
    counts_toward_cap: boolean | null;
  } | null;
  // A by-id invite sees no trace of a hidden email invite (DEV-587): a decline from one is no cooldown,
  // and a LIVE pending one is judged as if it were absent, so every rule (caps, pair limit) answers
  // exactly as for a fresh invite; only when the invite would be allowed does it take the no-write path below.
  const hiddenEmail = !!row && !viaEmail && row.via_email === true;
  const hiddenLive = hiddenEmail && row.status === "pending" && !inviteExpired(row.created_at, now);
  const existing: ExistingInvite | null =
    row && !hiddenEmail ? { status: row.status, respondedAt: row.responded_at, createdAt: row.created_at } : null;
  // Exempt from the invitee cap only through a relationship the invitee shares (not "I follow them").
  const friend = exemptFromInviteeCap({ followsMe: rel.followsMe, played });
  const pairRows = ((pairRes.data ?? []) as { id: string; via_email: boolean | null }[]).map((r) => ({
    viaEmail: r.via_email === true,
  }));

  const decision = mayInvite({
    inviterId: viewerId,
    inviteeId,
    inviterIsMember,
    inviteeIsMember: members.has(inviteeId),
    existing,
    memberCount: members.size,
    pendingCount: pending.length,
    // The hidden row is judged as absent, so it must not weigh on the invitee's count either.
    inviteePendingCount: Math.max(0, (counted.count ?? 0) - (hiddenLive && row.counts_toward_cap !== false ? 1 : 0)),
    friend,
    pairPending: pairPendingCount(pairRows, viaEmail),
    now,
  });
  // Idempotent: a live pending VISIBLE invitation (any inviter) answers like a fresh one. The row is
  // never modified here (DEV-587, round 3), whoever made it; a by-id success only records the viewer's
  // mark so their chip matches a fresh invite. A hidden email invite is judged as absent (above) and
  // continues below; it is never touched either.
  if (decision === "already" && row) {
    if (viaEmail) return { status: "ok", inviteId: row.id };
    const markId = await ensureMark(db, leagueId, viewerId, inviteeId);
    return markId ? { status: "ok", inviteId: markId } : { status: "error" };
  }
  // Email invites have their own silent cap per league (the route answers ok either way): it does not
  // depend on whether the address has an account, and it never shows in a by-id answer.
  if (viaEmail && pendingAll.length - pending.length >= MAX_PENDING_INVITES_PER_LEAGUE) return { status: "notFound" };
  if (decision !== "ok") return { status: decision === "already" ? "notFound" : decision };
  if (!named) return { status: "notFound" };

  // A block between the two (DEV-592), after every other rule so their answers do not change. The
  // blocked player's invite looks like a success and writes nothing (a throwaway id by id, `ok` by
  // email); the blocker cannot invite someone they blocked (they know: the same not-found).
  if (blocks.blockedMe) return viaEmail ? { status: "notFound" } : { status: "ok", inviteId: randomUUID() };
  if (blocks.iBlocked) return { status: "notFound" };

  // Allowed by every rule, and the live pending row is a hidden email invite: leave it exactly as it is
  // (no inviter, flag or created_at change) and record only the viewer's mark.
  if (hiddenLive && row) {
    const markId = await ensureMark(db, leagueId, viewerId, inviteeId);
    return markId ? { status: "ok", inviteId: markId } : { status: "error" };
  }

  const flags = { via_email: viaEmail, counts_toward_cap: !friend };
  if (row) {
    // Back to pending, guarded by the status we read so two racing re-invites cannot both win.
    const upd = await db
      .from("league_invites")
      .update({
        status: "pending",
        inviter_id: viewerId,
        created_at: now.toISOString(),
        responded_at: null,
        ...flags,
      })
      .eq("id", row.id)
      .eq("status", row.status)
      .select("id");
    if (upd.error) {
      // The invitee-limit trigger (0027) raised: same answer as any unavailable player.
      if (capErrorOf(upd.error) === "inviteeLimit") return { status: "notFound" };
      console.error("league invites: re-invite failed", upd.error.code);
      return { status: "error" };
    }
    if (!upd.data || upd.data.length === 0) return { status: "notFound" };
    const after = await afterWrite(db, leagueId, viewerId, inviteeId, viaEmail);
    return after === null ? { status: "error" } : { status: "ok", inviteId: after || row.id };
  }

  const ins = await db
    .from("league_invites")
    .insert({ league_id: leagueId, inviter_id: viewerId, invitee_id: inviteeId, ...flags })
    .select("id")
    .single();
  if (ins.error) {
    if (ins.error.code === "23505" || capErrorOf(ins.error) === "inviteeLimit") return { status: "notFound" };
    console.error("league invites: insert failed", ins.error.code);
    return { status: "error" };
  }
  const after = await afterWrite(db, leagueId, viewerId, inviteeId, viaEmail);
  return after === null ? { status: "error" } : { status: "ok", inviteId: after || (ins.data as { id: string }).id };
}

/**
 * After a row was created or revived, by id or by email: every older mark for that invitee is stale and
 * goes; a by-id invite then writes the viewer's fresh mark. Returns the viewer's mark id (by id), "" (by
 * email, no mark) or null on an error.
 */
async function afterWrite(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
  inviteeId: string,
  viaEmail: boolean,
): Promise<string | null> {
  if (!(await clearMarks(db, leagueId, inviteeId))) return null;
  return viaEmail ? "" : ensureMark(db, leagueId, viewerId, inviteeId);
}

/**
 * Players whose name equals `name` (case-insensitive, exact), for a MEMBER (the route checked).
 * Excludes yourself, members, pending invites and the decline cooldown. Null on an error.
 */
export async function findByName(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
  name: string,
  now: Date = new Date(),
): Promise<FoundPlayer[] | null> {
  const [found, members, leagueInvites, chips, blockedByMe] = await Promise.all([
    db
      .from("profiles")
      .select("id, display_name, avatar, avatar_upload_status, avatar_upload_token, created_at")
      .ilike("display_name", escapeLike(name))
      .limit(50),
    memberIds(db, leagueId),
    db.from("league_invites").select("invitee_id, status, responded_at, created_at, via_email").eq("league_id", leagueId),
    viewerChips(db, leagueId, viewerId, now),
    myBlockedIds(db, viewerId),
  ]);
  if (found.error || leagueInvites.error || !members || !chips || !blockedByMe) {
    console.error("league invites: find failed", found.error?.code ?? leagueInvites.error?.code);
    return null;
  }
  // Per viewer (DEV-587, round 4): another member's live invite never excludes a player here; only the
  // decline cooldown of visible rows does, plus the viewer's own chips (a mark and a live pending row).
  const invites = cooldownInvites(
    (
      (leagueInvites.data ?? []) as {
        invitee_id: string;
        status: InviteStatus;
        responded_at: string | null;
        created_at: string;
        via_email: boolean | null;
      }[]
    ).map((r) => ({
      inviteeId: r.invitee_id,
      viaEmail: r.via_email === true,
      invite: { status: r.status, respondedAt: r.responded_at, createdAt: r.created_at },
    })),
    now,
  );
  const nowIso = now.toISOString();
  for (const inviteeId of chips.keys()) {
    invites.set(inviteeId, { status: "pending", respondedAt: null, createdAt: nowIso });
  }
  const matches: NameMatch[] = (
    (found.data ?? []) as {
      id: string;
      display_name: string | null;
      avatar: string | null;
      avatar_upload_status: string | null;
      avatar_upload_token: string | null;
      created_at: string;
    }[]
  ).map((r) => ({ id: r.id, name: r.display_name, avatar: shownAvatar(r), createdAt: r.created_at }));
  return pickMatches(excludeBlocked(matches, blockedByMe), viewerId, members, invites, now);
}

/**
 * Withdraw by MARK id (DEV-587, round 4, `withdrawAction`). A member deletes their own mark, and the
 * invite row too when it is pending, visible and theirs; a hidden email row is never touched by a
 * member. The league admin may use any mark of the league: the pending row and every mark for that
 * invitee go. Anything else is `notFound`.
 */
export async function withdrawInvite(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
  markId: string,
): Promise<"ok" | "notFound" | "error"> {
  const [markRes, league] = await Promise.all([
    db
      .from("league_invite_marks")
      .select("id, inviter_id, invitee_id")
      .eq("id", markId)
      .eq("league_id", leagueId)
      .maybeSingle(),
    db.from("leagues").select("admin_id").eq("id", leagueId).maybeSingle(),
  ]);
  if (markRes.error || league.error) {
    console.error("league invites: withdraw lookup failed", markRes.error?.code ?? league.error?.code);
    return "error";
  }
  const mark = markRes.data as { id: string; inviter_id: string; invitee_id: string } | null;
  const lg = league.data as { admin_id: string } | null;
  if (!mark || !lg) return "notFound";
  const rowRes = await db
    .from("league_invites")
    .select("id, inviter_id, status, via_email")
    .eq("league_id", leagueId)
    .eq("invitee_id", mark.invitee_id)
    .maybeSingle();
  if (rowRes.error) {
    console.error("league invites: withdraw row lookup failed", rowRes.error.code);
    return "error";
  }
  const row = rowRes.data as { id: string; inviter_id: string; status: InviteStatus; via_email: boolean | null } | null;
  const action = withdrawAction(
    viewerId,
    { inviterId: mark.inviter_id },
    row ? { inviterId: row.inviter_id, status: row.status, viaEmail: row.via_email === true } : null,
    lg.admin_id,
  );
  if (action === "notFound") return "notFound";
  if (action === "dropMark") {
    const drop = await db.from("league_invite_marks").delete().eq("id", mark.id);
    if (drop.error) {
      console.error("league invites: drop mark failed", drop.error.code);
      return "error";
    }
    return "ok";
  }
  if (row) {
    const del = await db.from("league_invites").delete().eq("id", row.id).eq("status", "pending");
    if (del.error) {
      console.error("league invites: withdraw failed", del.error.code);
      return "error";
    }
  }
  if (!(await clearMarks(db, leagueId, mark.invitee_id))) return "error";
  return "ok";
}

/** My pending invitations, newest first. Null on an error. */
export async function loadMyInvitations(db: SupabaseClient, viewerId: string): Promise<InvitationRow[] | null> {
  const res = await db
    .from("league_invites")
    .select("id, league_id, inviter_id, created_at")
    .eq("invitee_id", viewerId)
    .eq("status", "pending")
    .gte("created_at", inviteCutoff(new Date()))
    .order("created_at", { ascending: false })
    .limit(INVITATIONS_LIMIT);
  if (res.error) {
    console.error("league invites: mine failed", res.error);
    return null;
  }
  const invites = ((res.data ?? []) as { id: string; league_id: string; inviter_id: string; created_at: string }[]).map(
    (r) => ({ id: r.id, leagueId: r.league_id, inviterId: r.inviter_id, createdAt: r.created_at }),
  );
  if (invites.length === 0) return [];
  const leagueIds = [...new Set(invites.map((i) => i.leagueId))];
  const inviterIds = [...new Set(invites.map((i) => i.inviterId))];
  const [leaguesRes, profiles] = await Promise.all([
    db.from("leagues").select("id, name, visibility").in("id", leagueIds),
    profilesByIds(db, inviterIds),
  ]);
  if (leaguesRes.error || !profiles) {
    console.error("league invites: details failed", leaguesRes.error);
    return null;
  }
  const leagues = new Map(
    ((leaguesRes.data ?? []) as { id: string; name: string; visibility: string }[]).map((l) => [
      l.id,
      { name: l.name, visibility: levelOf(l.visibility) },
    ]),
  );
  const names = new Map([...profiles.entries()].map(([id, p]) => [id, p.name]));
  return shapeInvitations(invites, leagues, names);
}

export type RespondResult = { status: "ok"; leagueId: string } | { status: "notFound" | "error" } | { status: Exclude<JoinOutcome, "ok" | "error"> };

/** Accept or decline one of MY invitations. Idempotent; another player's invitation is `notFound`. */
export async function respondToInvitation(
  db: SupabaseClient,
  viewerId: string,
  inviteId: string,
  answer: "accept" | "decline",
  now: Date = new Date(),
): Promise<RespondResult> {
  const res = await db
    .from("league_invites")
    .select("id, league_id, inviter_id, status, created_at")
    .eq("id", inviteId)
    .eq("invitee_id", viewerId)
    .maybeSingle();
  if (res.error) {
    console.error("league invites: respond lookup failed", res.error);
    return { status: "error" };
  }
  const inv = res.data as {
    id: string;
    league_id: string;
    inviter_id: string;
    status: InviteStatus;
    created_at: string;
  } | null;
  if (!inv) return { status: "notFound" };
  // An expired pending invitation is gone (DEV-587).
  if (inv.status === "pending" && inviteExpired(inv.created_at, now)) return { status: "notFound" };

  if (answer === "decline") {
    if (inv.status === "declined") return { status: "ok", leagueId: inv.league_id };
    if (inv.status !== "pending") return { status: "notFound" };
    const upd = await db
      .from("league_invites")
      .update({ status: "declined", responded_at: now.toISOString() })
      .eq("id", inv.id)
      .eq("status", "pending");
    if (upd.error) {
      console.error("league invites: decline failed", upd.error);
      return { status: "error" };
    }
    return { status: "ok", leagueId: inv.league_id };
  }

  // Accept: only a pending invitation (or an accepted one whose member row is still there).
  if (inv.status === "declined") return { status: "notFound" };
  const already = await isMember(db, inv.league_id, viewerId);
  if (inv.status === "accepted") {
    return already ? { status: "ok", leagueId: inv.league_id } : { status: "notFound" };
  }
  if (!already) {
    const outcome = await insertLeagueMember(db, inv.league_id, viewerId, "member");
    if (outcome === "error") {
      // A racing second accept may have inserted the row first: then we are in, which is the goal.
      if (!(await isMember(db, inv.league_id, viewerId))) return { status: "error" };
    } else if (outcome !== "ok") {
      return { status: outcome };
    } else {
      await recordInviter(db, viewerId, inv.inviter_id);
    }
  }
  const upd = await db
    .from("league_invites")
    .update({ status: "accepted", responded_at: now.toISOString() })
    .eq("id", inv.id)
    .eq("status", "pending");
  if (upd.error) {
    // The member row is in; the invitation is only a record. Report success so the player lands in the league.
    console.error("league invites: accept mark failed", upd.error);
  }
  return { status: "ok", leagueId: inv.league_id };
}

/** Decline ALL of MY pending invitations (DEV-587). Returns how many were declined, or null on an error. */
export async function declineAllInvitations(
  db: SupabaseClient,
  viewerId: string,
  now: Date = new Date(),
): Promise<number | null> {
  const upd = await db
    .from("league_invites")
    .update({ status: "declined", responded_at: now.toISOString() })
    .eq("invitee_id", viewerId)
    .eq("status", "pending")
    .select("id");
  if (upd.error) {
    console.error("league invites: decline all failed", upd.error);
    return null;
  }
  return (upd.data ?? []).length;
}

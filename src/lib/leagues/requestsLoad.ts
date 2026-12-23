import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";
import { blockEdges } from "@/lib/moderation/load";
import { recordInviter } from "@/lib/invites/recordInviter";
import { REQUEST_EXPIRY_DAYS } from "./limits";
import { insertLeagueMember, type JoinOutcome } from "./join";
import {
  cooldownEnds,
  isExpired,
  requestCapErrorOf,
  requestStateOf,
  submitDecision,
  tallyByLeague,
  type RequestRow,
  type RequestState,
} from "./requests";
import { acceptsRequests, isPublic, levelOf, type LeagueLevel } from "./visibility";

// Join requests, the Supabase side (migration 0036). `db` is the SERVICE client: league_join_requests
// is server-only (RLS on, no policies, browser roles revoked). Every function runs only after the
// route authenticated the caller. Logs carry an error code only, never an id or a name.
//
// SHADOW rows (migration 0037): a request made while a block exists between requester and league
// admin is stored with shadow = true. REQUESTER-facing functions (myRequestRow, myRequestState,
// submitJoinRequest, withdrawRequest, listMyJoinRequests) treat it exactly like any pending request;
// ADMIN-facing functions (listPendingRequests, countPendingRequests, decideRequest) never see it.

const DAY_MS = 86_400_000;

function expiryCutoff(now: Date): string {
  return new Date(now.getTime() - REQUEST_EXPIRY_DAYS * DAY_MS).toISOString();
}

export interface LeagueCore {
  id: string;
  name: string;
  visibility: LeagueLevel;
  adminId: string;
  railPublicAt: string | null;
}

/** The few league columns every privacy decision needs. Null when unknown, malformed or on an error. */
export async function loadLeagueCore(db: SupabaseClient, leagueId: string): Promise<LeagueCore | null> {
  const { data, error } = await db
    .from("leagues")
    .select("id, name, visibility, admin_id, rail_public_at")
    .eq("id", leagueId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    name: data.name,
    visibility: levelOf(data.visibility),
    adminId: data.admin_id,
    railPublicAt: data.rail_public_at ?? null,
  };
}

async function isMemberOf(db: SupabaseClient, leagueId: string, profileId: string): Promise<boolean | null> {
  const { data, error } = await db
    .from("league_members")
    .select("profile_id")
    .eq("league_id", leagueId)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) return null;
  return !!data;
}

/** The requester's own row for one league (any status). Null when none or on an error (see `ok`). */
export async function myRequestRow(
  db: SupabaseClient,
  leagueId: string,
  requesterId: string,
): Promise<{ ok: boolean; row: (RequestRow & { shadow?: boolean }) | null }> {
  const { data, error } = await db
    .from("league_join_requests")
    .select("id, status, created_at, decided_at, shadow")
    .eq("league_id", leagueId)
    .eq("requester_id", requesterId)
    .maybeSingle();
  if (error) {
    console.error("requests: own row failed", error.code);
    return { ok: false, row: null };
  }
  return { ok: true, row: (data as (RequestRow & { shadow?: boolean }) | null) ?? null };
}

/** The state of the viewer's own request in one league, for the league page. */
export async function myRequestState(
  db: SupabaseClient,
  leagueId: string,
  requesterId: string,
  now: Date = new Date(),
): Promise<RequestState> {
  const { row } = await myRequestRow(db, leagueId, requesterId);
  return requestStateOf(row, now);
}

export type SubmitOutcome =
  | "not_found"
  | "use_join"
  | "member"
  | "requested"
  | "cooldown"
  | "too_many_requests"
  | "request_limit"
  | "error";

/**
 * `POST /api/leagues/[id]/requests`. An unknown league and an Invite only league both answer
 * `not_found` (one answer). A block either way stores a SHADOW row (migration 0037) and answers like
 * any request: the admin never sees it, the requester sees it exactly like a normal one, and the
 * flag survives a later unblock. Idempotent for an already pending request.
 */
export async function submitJoinRequest(
  db: SupabaseClient,
  leagueId: string,
  requesterId: string,
  now: Date = new Date(),
): Promise<SubmitOutcome> {
  const league = await loadLeagueCore(db, leagueId);
  if (!league) return "not_found";
  if (isPublic(league.visibility)) return "use_join";
  if (!acceptsRequests(league.visibility)) return "not_found";

  const member = await isMemberOf(db, leagueId, requesterId);
  if (member === null) return "error";
  if (member) return "member";

  const blocks = await blockEdges(db, requesterId, league.adminId);
  if (!blocks) return "error";
  const blocked = blocks.iBlocked || blocks.blockedMe;

  const own = await myRequestRow(db, leagueId, requesterId);
  if (!own.ok) return "error";
  const decision = submitDecision(own.row, now);
  if (decision === "already_pending") return "requested";
  if (decision === "cooldown") return "cooldown";

  // A shadow row stays shadow (a later unblock must not reveal it); a new one is shadow when blocked now.
  const shadow = blocked || own.row?.shadow === true;
  const fresh = { status: "pending", created_at: now.toISOString(), decided_at: null, decided_by: null, shadow };
  const write =
    decision === "revive" && own.row
      ? await db.from("league_join_requests").update(fresh).eq("id", own.row.id)
      : await db.from("league_join_requests").insert({ league_id: leagueId, requester_id: requesterId, ...fresh });
  if (write.error) {
    const cap = requestCapErrorOf(write.error);
    if (cap === "requestLimit") return "request_limit";
    if (cap === "tooManyRequests") return "too_many_requests";
    console.error("requests: write failed", write.error.code);
    return "error";
  }
  return "requested";
}

/** Withdraw the caller's own pending request. Always succeeds from the caller's view. */
export async function withdrawRequest(db: SupabaseClient, requestId: string, requesterId: string): Promise<boolean> {
  const res = await db
    .from("league_join_requests")
    .update({ status: "withdrawn", decided_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("requester_id", requesterId)
    .eq("status", "pending");
  if (res.error) {
    console.error("requests: withdraw failed", res.error.code);
    return false;
  }
  return true;
}

export interface MyJoinRequest {
  id: string;
  leagueId: string;
  leagueName: string;
  status: "pending" | "declined";
  createdAt: string;
  /** For a declined row: when the requester may ask again. */
  cooldownUntil: string | null;
}

/** The caller's pending and cooling-down requests, newest first. Null on an error. */
export async function listMyJoinRequests(
  db: SupabaseClient,
  requesterId: string,
  now: Date = new Date(),
): Promise<MyJoinRequest[] | null> {
  const res = await db
    .from("league_join_requests")
    .select("id, league_id, status, created_at, decided_at")
    .eq("requester_id", requesterId)
    .in("status", ["pending", "declined"])
    .order("created_at", { ascending: false })
    .limit(50);
  if (res.error) {
    console.error("requests: list own failed", res.error.code);
    return null;
  }
  const rows = ((res.data ?? []) as (RequestRow & { league_id: string })[]).filter((r) => {
    const state = requestStateOf(r, now);
    return state.kind !== "none";
  });
  if (rows.length === 0) return [];
  const leagues = await db.from("leagues").select("id, name").in("id", [...new Set(rows.map((r) => r.league_id))]);
  if (leagues.error) {
    console.error("requests: list leagues failed", leagues.error.code);
    return null;
  }
  const names = new Map(((leagues.data ?? []) as { id: string; name: string }[]).map((l) => [l.id, l.name]));
  return rows
    .filter((r) => names.has(r.league_id))
    .map((r) => ({
      id: r.id,
      leagueId: r.league_id,
      leagueName: names.get(r.league_id) ?? "",
      status: r.status === "declined" ? ("declined" as const) : ("pending" as const),
      createdAt: r.created_at,
      cooldownUntil: r.status === "declined" ? cooldownEnds(r) : null,
    }));
}

export interface PendingRequestView {
  id: string;
  createdAt: string;
  /** Narrow on purpose (not the player card): what the admin needs to decide. No player id. */
  player: { name: string; avatar: string | null; memberSince: string | null; gamesPlayed: number };
}

/** The league's pending, unexpired requests, oldest first. Null on an error. */
export async function listPendingRequests(
  db: SupabaseClient,
  leagueId: string,
  now: Date = new Date(),
): Promise<PendingRequestView[] | null> {
  const res = await db
    .from("league_join_requests")
    .select("id, requester_id, created_at")
    .eq("league_id", leagueId)
    .eq("status", "pending")
    .eq("shadow", false)
    .gt("created_at", expiryCutoff(now))
    .order("created_at", { ascending: true })
    .limit(100);
  if (res.error) {
    console.error("requests: queue failed", res.error.code);
    return null;
  }
  const rows = (res.data ?? []) as { id: string; requester_id: string; created_at: string }[];
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.requester_id);

  const profilesRes = await db
    .from("profiles")
    .select("id, display_name, avatar, avatar_upload_status, avatar_upload_token, created_at")
    .in("id", ids);
  if (profilesRes.error) {
    console.error("requests: queue profiles failed", profilesRes.error.code);
    return null;
  }
  const profiles = new Map(
    ((profilesRes.data ?? []) as {
      id: string;
      display_name: string | null;
      avatar: string | null;
      avatar_upload_status: string | null;
      avatar_upload_token: string | null;
      created_at: string;
    }[]).map((p) => [p.id, p]),
  );

  const counts = await Promise.all(
    ids.map((id) => db.from("game_results").select("game_id", { count: "exact", head: true }).eq("profile_id", id)),
  );
  if (counts.some((c) => c.error)) {
    console.error("requests: queue games failed");
    return null;
  }

  return rows.map((r, i) => {
    const p = profiles.get(r.requester_id);
    return {
      id: r.id,
      createdAt: r.created_at,
      player: {
        name: p?.display_name?.trim() || "Player",
        avatar: p ? shownAvatar(p) : null,
        memberSince: p?.created_at ?? null,
        gamesPlayed: counts[i].count ?? 0,
      },
    };
  });
}

export async function countPendingRequests(db: SupabaseClient, leagueId: string, now: Date = new Date()): Promise<number | null> {
  const res = await db
    .from("league_join_requests")
    .select("id", { count: "exact", head: true })
    .eq("league_id", leagueId)
    .eq("status", "pending")
    .eq("shadow", false)
    .gt("created_at", expiryCutoff(now));
  if (res.error) {
    console.error("requests: count failed", res.error.code);
    return null;
  }
  return res.count ?? 0;
}

/**
 * Pending, unexpired, non-shadow requests for several leagues in ONE query (the "N requests" chip on
 * /leagues). Only ever called with leagues the viewer administers. Null on an error, so the caller
 * leaves the count out rather than showing a wrong one.
 */
export async function countPendingRequestsFor(
  db: SupabaseClient,
  leagueIds: readonly string[],
  now: Date = new Date(),
): Promise<Map<string, number> | null> {
  if (leagueIds.length === 0) return new Map();
  const res = await db
    .from("league_join_requests")
    .select("league_id")
    .in("league_id", [...leagueIds])
    .eq("status", "pending")
    .eq("shadow", false)
    .gt("created_at", expiryCutoff(now))
    .limit(5000);
  if (res.error) {
    console.error("requests: grouped count failed", res.error.code);
    return null;
  }
  return tallyByLeague((res.data ?? []) as { league_id: string }[]);
}

export type DecisionOutcome = "ok" | "already" | "not_found" | Exclude<JoinOutcome, "ok"> ;

/**
 * Accept or decline one request of this league (the route checked the caller is the admin).
 * `not_found` unless the row belongs to this league and is pending and unexpired; a repeat of the
 * same decision answers `already` (idempotent). Accept goes through `insertLeagueMember`, the one
 * member insert, so the 100 / 25 caps apply; a cap failure leaves the request pending.
 */
export async function decideRequest(
  db: SupabaseClient,
  league: Pick<LeagueCore, "id" | "adminId">,
  requestId: string,
  decision: "accept" | "decline",
  now: Date = new Date(),
): Promise<DecisionOutcome> {
  const res = await db
    .from("league_join_requests")
    .select("id, requester_id, status, created_at, decided_at")
    .eq("id", requestId)
    .eq("league_id", league.id)
    .eq("shadow", false)
    .maybeSingle();
  if (res.error) {
    console.error("requests: decide load failed", res.error.code);
    return "error";
  }
  const row = res.data as (RequestRow & { requester_id: string }) | null;
  if (!row) return "not_found";
  const wanted = decision === "accept" ? "accepted" : "declined";
  if (row.status === wanted) return "already";
  if (row.status !== "pending" || isExpired(row.created_at, now)) return "not_found";

  if (decision === "accept") {
    const member = await isMemberOf(db, league.id, row.requester_id);
    if (member === null) return "error";
    if (!member) {
      const outcome = await insertLeagueMember(db, league.id, row.requester_id, "member");
      if (outcome !== "ok") return outcome;
      await recordInviter(db, row.requester_id, league.adminId);
    }
  }

  const upd = await db
    .from("league_join_requests")
    .update({ status: wanted, decided_at: now.toISOString(), decided_by: league.adminId })
    .eq("id", row.id)
    .eq("status", "pending");
  if (upd.error) {
    console.error("requests: decide write failed", upd.error.code);
    return "error";
  }
  return "ok";
}

/** A member sets whether the league shows on their profile (and in outsider rosters). */
export async function setShowOnProfile(
  db: SupabaseClient,
  leagueId: string,
  profileId: string,
  show: boolean,
): Promise<"ok" | "not_member" | "error"> {
  const res = await db
    .from("league_members")
    .update({ show_on_profile: show })
    .eq("league_id", leagueId)
    .eq("profile_id", profileId)
    .select("profile_id");
  if (res.error) {
    console.error("requests: show_on_profile failed", res.error.code);
    return "error";
  }
  return (res.data ?? []).length > 0 ? "ok" : "not_member";
}

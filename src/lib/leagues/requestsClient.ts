import { capKindOf, readJson, type CapKind } from "./view";
import type { JoinRequestRow, LeagueVisibility, MyJoinRequest } from "./privacy";

// Browser calls for the league privacy routes (spec 2026-11-20, section 6). Never throws; no server text
// reaches the screen: every failure is a status (or "network"), the 409 `code` and, for a cap, its kind.

export type Fail = { ok: false; status: number | "network"; code: string | null; cap: CapKind | null };

async function call(
  url: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<{ ok: true; json: unknown } | Fail> {
  try {
    const res = await fetch(url, {
      method,
      credentials: "same-origin",
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const json = await readJson(res);
    if (res.ok) return { ok: true, json };
    const raw = json && typeof json === "object" ? (json as { code?: unknown }).code : undefined;
    return {
      ok: false,
      status: res.status,
      code: typeof raw === "string" ? raw : null,
      cap: res.status === 409 ? capKindOf(json) : null,
    };
  } catch {
    return { ok: false, status: "network", code: null, cap: null };
  }
}

const enc = encodeURIComponent;
const BAD: Fail = { ok: false, status: 500, code: null, cap: null };

/** Ask to join a By request league. `member` means you already belong. */
export async function requestToJoin(leagueId: string): Promise<{ ok: true; status: "requested" | "member" } | Fail> {
  const r = await call(`/api/leagues/${enc(leagueId)}/requests`, "POST");
  if (!r.ok) return r;
  const status = (r.json as { status?: unknown } | null)?.status;
  return { ok: true, status: status === "member" ? "member" : "requested" };
}

/** Withdraw one of my own requests. Always 200 on the server. */
export async function withdrawJoinRequest(requestId: string): Promise<{ ok: true } | Fail> {
  const r = await call(`/api/join-requests/${enc(requestId)}`, "DELETE");
  return r.ok ? { ok: true } : r;
}

export type MyRequestsLookup = { ok: true; requests: MyJoinRequest[] } | Fail;

export async function fetchMyRequests(): Promise<MyRequestsLookup> {
  const r = await call("/api/join-requests", "GET");
  if (!r.ok) return r;
  const list = (r.json as { requests?: MyJoinRequest[] } | null)?.requests;
  return Array.isArray(list) ? { ok: true, requests: list } : BAD;
}

export type QueueLookup = { ok: true; requests: JoinRequestRow[] } | Fail;

/** The waiting requests of a league I run. */
export async function fetchLeagueRequests(leagueId: string): Promise<QueueLookup> {
  const r = await call(`/api/leagues/${enc(leagueId)}/requests`, "GET");
  if (!r.ok) return r;
  const list = (r.json as { requests?: JoinRequestRow[] } | null)?.requests;
  return Array.isArray(list) ? { ok: true, requests: list } : BAD;
}

export async function decideJoinRequest(
  leagueId: string,
  requestId: string,
  decision: "accept" | "decline",
): Promise<{ ok: true } | Fail> {
  const r = await call(`/api/leagues/${enc(leagueId)}/requests/${enc(requestId)}/${decision}`, "POST");
  return r.ok ? { ok: true } : r;
}

export interface LevelPatch {
  visibility?: LeagueVisibility;
  confirm?: "public" | "downgrade";
  railPublic?: boolean;
}

/** `PATCH /api/leagues/[id]`. A 409 with code `confirm_required` is not an error for the caller to show: ask first. */
export async function patchLeague(leagueId: string, patch: LevelPatch): Promise<{ ok: true } | Fail> {
  const r = await call(`/api/leagues/${enc(leagueId)}`, "PATCH", patch);
  return r.ok ? { ok: true } : r;
}

/** My own "show this league on my profile" choice. */
export async function setShowOnProfile(leagueId: string, showOnProfile: boolean): Promise<{ ok: true } | Fail> {
  const r = await call(`/api/leagues/${enc(leagueId)}/me`, "PATCH", { showOnProfile });
  return r.ok ? { ok: true } : r;
}

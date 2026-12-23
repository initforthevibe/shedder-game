import type { FoundPlayer } from "./findPlayer";
import type { InvitableRow, InvitationRow } from "./invites";
import { capKindOf, readJson, type CapKind } from "./view";

// Browser calls for league invitations (DEV-585). Never throws; no server text reaches the screen:
// every failure is a status (or "network") plus, for a 409, the cap it named.

export type Failure = { ok: false; status: number | "network"; cap: CapKind | null };

async function call(url: string, method: "GET" | "POST" | "DELETE", body?: unknown): Promise<{ ok: true; json: unknown } | Failure> {
  try {
    const res = await fetch(url, {
      method,
      credentials: "same-origin",
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const json = await readJson(res);
    if (res.ok) return { ok: true, json };
    return { ok: false, status: res.status, cap: res.status === 409 ? capKindOf(json) : null };
  } catch {
    return { ok: false, status: "network", cap: null };
  }
}

export type InvitationsLookup = { ok: true; invitations: InvitationRow[] } | Failure;

export async function fetchInvitations(): Promise<InvitationsLookup> {
  const r = await call("/api/invitations", "GET");
  if (!r.ok) return r;
  const list = (r.json as { invitations?: InvitationRow[] } | null)?.invitations;
  return Array.isArray(list) ? { ok: true, invitations: list } : { ok: false, status: 500, cap: null };
}

export type AnswerResult = { ok: true; leagueId: string | null } | Failure;

export async function answerInvitation(id: string, answer: "accept" | "decline"): Promise<AnswerResult> {
  const r = await call(`/api/invitations/${encodeURIComponent(id)}/${answer}`, "POST");
  if (!r.ok) return r;
  const leagueId = (r.json as { leagueId?: unknown } | null)?.leagueId;
  return { ok: true, leagueId: typeof leagueId === "string" ? leagueId : null };
}

/** Decline every pending invitation of mine (DEV-587). */
export async function declineAllInvitations(): Promise<{ ok: true } | Failure> {
  const r = await call("/api/invitations/decline-all", "POST");
  return r.ok ? { ok: true } : r;
}

export interface InvitableData {
  friends: InvitableRow[];
  memberCount: number;
  maxMembers: number;
}
export type InvitableLookup = ({ ok: true } & InvitableData) | Failure;

export async function fetchInvitable(leagueId: string): Promise<InvitableLookup> {
  const r = await call(`/api/leagues/${encodeURIComponent(leagueId)}/invitable`, "GET");
  if (!r.ok) return r;
  const j = r.json as Partial<InvitableData> | null;
  if (!j || !Array.isArray(j.friends) || typeof j.memberCount !== "number") return { ok: false, status: 500, cap: null };
  return { ok: true, friends: j.friends, memberCount: j.memberCount, maxMembers: typeof j.maxMembers === "number" ? j.maxMembers : 100 };
}

export type InviteSent = { ok: true; inviteId: string } | Failure;

export async function sendInvite(leagueId: string, inviteeId: string): Promise<InviteSent> {
  const r = await call(`/api/leagues/${encodeURIComponent(leagueId)}/invites`, "POST", { inviteeId });
  if (!r.ok) return r;
  const id = (r.json as { inviteId?: unknown } | null)?.inviteId;
  return typeof id === "string" ? { ok: true, inviteId: id } : { ok: false, status: 500, cap: null };
}

export async function withdrawInviteRequest(leagueId: string, inviteId: string): Promise<{ ok: true } | Failure> {
  const r = await call(`/api/leagues/${encodeURIComponent(leagueId)}/invites/${encodeURIComponent(inviteId)}`, "DELETE");
  return r.ok ? { ok: true } : r;
}

export type PlayerSearch = { ok: true; players: FoundPlayer[] } | Failure;

/** Exact-name search for the invite panel (DEV-586). */
export async function findPlayers(leagueId: string, name: string): Promise<PlayerSearch> {
  const r = await call(`/api/leagues/${encodeURIComponent(leagueId)}/find?name=${encodeURIComponent(name)}`, "GET");
  if (!r.ok) return r;
  const list = (r.json as { players?: FoundPlayer[] } | null)?.players;
  return Array.isArray(list) ? { ok: true, players: list } : { ok: false, status: 500, cap: null };
}

/** Invite by email address. A success says nothing about whether the address has an account. */
export async function inviteByEmail(leagueId: string, email: string): Promise<{ ok: true } | Failure> {
  const r = await call(`/api/leagues/${encodeURIComponent(leagueId)}/invites/by-email`, "POST", { email });
  return r.ok ? { ok: true } : r;
}

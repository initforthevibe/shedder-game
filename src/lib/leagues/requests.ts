// Join requests of By request leagues (migration 0036): the pure rules. One row per league and
// requester; a re-request after a decline (once the cooldown has passed) or a withdrawal revives the
// row. No Supabase imports here, see requestsLoad.ts for the calls.

import { REQUEST_COOLDOWN_DAYS, REQUEST_EXPIRY_DAYS } from "./limits";

export type RequestStatus = "pending" | "accepted" | "declined" | "withdrawn" | "closed";

export interface RequestRow {
  id: string;
  status: RequestStatus;
  created_at: string;
  decided_at: string | null;
}

const DAY_MS = 86_400_000;

/** A pending request older than REQUEST_EXPIRY_DAYS is expired (computed, no cron). */
export function isExpired(createdAt: string, now: Date): boolean {
  const t = Date.parse(createdAt);
  return !Number.isFinite(t) || now.getTime() - t >= REQUEST_EXPIRY_DAYS * DAY_MS;
}

/** When a declined requester may ask again (ISO). */
export function cooldownEnds(row: Pick<RequestRow, "created_at" | "decided_at">): string {
  const base = Date.parse(row.decided_at ?? row.created_at);
  return new Date((Number.isFinite(base) ? base : 0) + REQUEST_COOLDOWN_DAYS * DAY_MS).toISOString();
}

export type RequestState =
  | { kind: "none" }
  | { kind: "pending"; id: string; since: string }
  | { kind: "declined"; id: string; until: string };

/** What the requester sees on the league page for their own row. */
export function requestStateOf(row: RequestRow | null | undefined, now: Date): RequestState {
  if (!row) return { kind: "none" };
  if (row.status === "pending" && !isExpired(row.created_at, now)) {
    return { kind: "pending", id: row.id, since: row.created_at };
  }
  if (row.status === "declined") {
    const until = cooldownEnds(row);
    if (Date.parse(until) > now.getTime()) return { kind: "declined", id: row.id, until };
  }
  return { kind: "none" };
}

export type SubmitDecision = "insert" | "revive" | "already_pending" | "cooldown";

/** What a new request does with the existing row (if any). */
export function submitDecision(row: RequestRow | null | undefined, now: Date): SubmitDecision {
  if (!row) return "insert";
  const state = requestStateOf(row, now);
  if (state.kind === "pending") return "already_pending";
  if (state.kind === "declined") return "cooldown";
  return "revive";
}

/** The transitions the routes make. Anything else is refused. */
export function nextRequestState(
  from: RequestStatus,
  action: "accept" | "decline" | "withdraw" | "close" | "request",
): RequestStatus | null {
  switch (action) {
    case "accept":
      return from === "pending" ? "accepted" : null;
    case "decline":
      return from === "pending" ? "declined" : null;
    case "withdraw":
      return from === "pending" ? "withdrawn" : null;
    case "close":
      return from === "pending" ? "closed" : null;
    case "request":
      // A declined row may be revived only after the cooldown (submitDecision checks it); an accepted
      // one only after the player has left the league.
      return from === "pending" ? null : "pending";
  }
}

/** What the database trigger errors (P0001 messages, migration 0036) mean. */
export type RequestCapError = "requestLimit" | "tooManyRequests";

export function requestCapErrorOf(error: { code?: string; message?: string } | null | undefined): RequestCapError | null {
  if (!error || error.code !== "P0001") return null;
  const m = error.message ?? "";
  if (m.includes("league request queue is full")) return "requestLimit";
  if (m.includes("too many pending join requests")) return "tooManyRequests";
  return null;
}

/** How many requests an admin still has to answer in one league: the chip on the league card. */
export function requestsChipLabel(count: number | null | undefined): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count <= 0) return null;
  return `${count} ${count === 1 ? "request" : "requests"}`;
}

/**
 * Counts pending rows per league from one grouped read. The rows must already be pending, unexpired
 * and non-shadow (the query filters them); a league with none is simply absent.
 */
export function tallyByLeague(rows: readonly { league_id: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.league_id, (out.get(r.league_id) ?? 0) + 1);
  return out;
}

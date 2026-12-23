import {
  INVITE_EXPIRY_DAYS,
  MAX_LEAGUE_MEMBERS,
  MAX_PENDING_INVITES_PER_INVITEE,
  MAX_PENDING_INVITES_PER_LEAGUE,
  MAX_PENDING_PER_INVITER_PER_INVITEE,
  REINVITE_COOLDOWN_DAYS,
} from "./limits";
import type { LeagueLevel } from "./visibility";

// Pure rules for league invitations (DEV-585). No React, no Supabase.

export type InviteStatus = "pending" | "accepted" | "declined";

export interface ExistingInvite {
  status: InviteStatus;
  respondedAt: string | null;
  /** When the invitation was made; a pending one older than the expiry is no longer pending. */
  createdAt?: string | null;
}

/** A friend: you follow them, they follow you, or you have played with them. */
export function isFriend(rel: { iFollow: boolean; followsMe: boolean; played: boolean }): boolean {
  return rel.iFollow || rel.followsMe || rel.played;
}

/**
 * Whether an invite skips the invitee's cap of non-friend invitations (DEV-587). Only a relationship
 * the invitee shares or chose counts: they follow the inviter, or the two have played together. The
 * inviter following the invitee alone does NOT (one side can do that unilaterally), so it cannot be
 * used to dodge the cap.
 */
export function exemptFromInviteeCap(rel: { followsMe: boolean; played: boolean }): boolean {
  return rel.followsMe || rel.played;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** True when an invitation made at `createdAt` has expired (DEV-587). A missing or unreadable date is not expired. */
export function inviteExpired(createdAt: string | null | undefined, now: Date): boolean {
  if (!createdAt) return false;
  const at = new Date(createdAt).getTime();
  if (Number.isNaN(at)) return false;
  return now.getTime() - at > INVITE_EXPIRY_DAYS * DAY_MS;
}

/** The ISO instant before which a pending invitation counts as expired (for `created_at >= cutoff` filters). */
export function inviteCutoff(now: Date): string {
  return new Date(now.getTime() - INVITE_EXPIRY_DAYS * DAY_MS).toISOString();
}

/** A pending row that has not expired. */
export function isLivePending(existing: ExistingInvite | null, now: Date): boolean {
  return !!existing && existing.status === "pending" && !inviteExpired(existing.createdAt, now);
}

/**
 * Rows the INVITER may see or react to (DEV-587): invitations made by email are invisible to the
 * inviter side (chips, name search), so their existence cannot confirm that an address belongs to a
 * player. Everything that lists or excludes players for an inviter goes through this.
 */
export function visibleInviteRows<T extends { viaEmail: boolean }>(rows: readonly T[]): T[] {
  return rows.filter((r) => !r.viaEmail);
}

/**
 * How many of the inviter's pending (unexpired) invitations on one invitee count toward the pair
 * limit: a by-email invite counts all of them (its refusal is silent), a by-id invite only the
 * non-email ones, so an email invite can never change what a by-id invite answers.
 */
export function pairPendingCount(rows: readonly { viaEmail: boolean }[], newIsEmail: boolean): number {
  return newIsEmail ? rows.length : rows.filter((r) => !r.viaEmail).length;
}

/**
 * May a row that already exists go back to pending? A pending row never; a declined row only after
 * the cooldown (counted from `respondedAt`); an accepted row yes (the invitee is checked as a
 * member separately, so an accepted row of a player who is no longer in the league is re-invitable).
 */
export function reinviteAllowed(existing: ExistingInvite | null, now: Date): boolean {
  if (!existing) return true;
  if (existing.status === "pending") return inviteExpired(existing.createdAt, now);
  if (existing.status === "accepted") return true;
  if (!existing.respondedAt) return true;
  const at = new Date(existing.respondedAt).getTime();
  if (Number.isNaN(at)) return true;
  return now.getTime() - at >= REINVITE_COOLDOWN_DAYS * DAY_MS;
}

/** `already`: a live pending invitation exists; it is answered exactly like a fresh success (DEV-587, idempotent). */
export type InviteDecision = "ok" | "already" | "notFound" | "full" | "pendingCap";

export interface InviteContext {
  inviterId: string;
  inviteeId: string;
  inviterIsMember: boolean;
  inviteeIsMember: boolean;
  existing: ExistingInvite | null;
  memberCount: number;
  pendingCount: number;
  /** Pending, unexpired invitations the invitee holds that count toward the cap (friend invites do not). */
  inviteePendingCount: number;
  /** The invitation comes from a friend: it neither counts toward nor is blocked by the per-invitee cap. */
  friend: boolean;
  /** `pairPendingCount` of the inviter's pending invitations on this invitee. */
  pairPending: number;
  now: Date;
}

/** True when the league has no room for one more member. */
export function leagueFull(memberCount: number): boolean {
  return memberCount >= MAX_LEAGUE_MEMBERS;
}

/**
 * The invite rule (DEV-586: any player may be invited, friends are only suggestions). The league
 * level answers (full, too many pending) come FIRST and depend on nothing about the invitee, so the
 * by-email route cannot reveal an account through them. Everything about the invitee that is not
 * allowed (yourself, already a member, already invited, decline cooldown, holding too many pending
 * invitations) is `notFound`: one answer, so no account is revealed.
 */
export function mayInvite(c: InviteContext): InviteDecision {
  if (!c.inviterIsMember) return "notFound";
  if (leagueFull(c.memberCount)) return "full";
  if (c.pendingCount >= MAX_PENDING_INVITES_PER_LEAGUE) return "pendingCap";
  if (c.inviterId === c.inviteeId) return "notFound";
  if (c.inviteeIsMember) return "notFound";
  if (isLivePending(c.existing, c.now)) return "already";
  if (!reinviteAllowed(c.existing, c.now)) return "notFound";
  if (!c.friend && c.inviteePendingCount >= MAX_PENDING_INVITES_PER_INVITEE) return "notFound";
  if (c.pairPending >= MAX_PENDING_PER_INVITER_PER_INVITEE) return "notFound";
  return "ok";
}

/**
 * What a withdraw does (DEV-587, round 4). `inviteId` in the route is a MARK id. `mark` is the mark
 * found by that id in the league (null when there is none), `row` the league's invite row for the
 * mark's invitee (null when none).
 * - no mark: `notFound`.
 * - league admin: `adminDelete` (the pending row, hidden or not, and every mark for that invitee).
 * - someone else's mark: `notFound`.
 * - own mark and the row is pending, visible and made by the viewer: `deleteRow` (the row goes, and
 *   every mark for that invitee with it, they belonged to that row).
 * - own mark otherwise (hidden email row, another member's row, no live row): `dropMark`, the row is
 *   never touched.
 */
export type WithdrawAction = "adminDelete" | "deleteRow" | "dropMark" | "notFound";

export function withdrawAction(
  viewerId: string,
  mark: { inviterId: string } | null,
  row: { inviterId: string; status: InviteStatus; viaEmail: boolean } | null,
  leagueAdminId: string,
): WithdrawAction {
  if (!mark) return "notFound";
  if (viewerId === leagueAdminId) return "adminDelete";
  if (mark.inviterId !== viewerId) return "notFound";
  if (row && row.status === "pending" && !row.viaEmail && row.inviterId === viewerId) return "deleteRow";
  return "dropMark";
}

/**
 * The invite chips of ONE viewer (DEV-587, round 4): invitee id to the viewer's MARK id. Strictly per
 * viewer: a chip exists iff the viewer holds a mark for the invitee AND a live (pending, unexpired)
 * invite row exists for that invitee, whoever made it and whatever its source. Another member's
 * visible invite gives no chip. `liveInviteeIds` must already be limited to live rows of the league.
 */
export function chipFor(
  marks: ReadonlyMap<string, string>,
  liveInviteeIds: Iterable<string>,
): Map<string, string> {
  const chips = new Map<string, string>();
  for (const inviteeId of liveInviteeIds) {
    const markId = marks.get(inviteeId);
    if (markId !== undefined) chips.set(inviteeId, markId);
  }
  return chips;
}

/**
 * Name-search exclusions from invite rows (DEV-587, round 4): only VISIBLE rows that are not live
 * pending (the decline cooldown and the like). A live pending invite excludes a player only through the
 * viewer's own chip (`chipFor`), never because another member invited them.
 */
export function cooldownInvites(
  rows: readonly { inviteeId: string; viaEmail: boolean; invite: ExistingInvite }[],
  now: Date,
): Map<string, ExistingInvite> {
  const out = new Map<string, ExistingInvite>();
  for (const r of visibleInviteRows(rows)) {
    if (!isLivePending(r.invite, now)) out.set(r.inviteeId, r.invite);
  }
  return out;
}

/** What the database trigger errors (P0001 messages, migration 0026) mean. */
export type CapError = "full" | "membershipLimit" | "createLimit" | "inviteeLimit";

export function capErrorOf(error: { code?: string; message?: string } | null | undefined): CapError | null {
  if (!error || error.code !== "P0001") return null;
  const m = error.message ?? "";
  if (m.includes("league is full")) return "full";
  if (m.includes("too many league memberships")) return "membershipLimit";
  if (m.includes("too many leagues created")) return "createLimit";
  if (m.includes("too many pending invitations")) return "inviteeLimit";
  return null;
}

export interface Candidate {
  id: string;
  /** Newest interaction with the inviter: a follow or a shared game. */
  at: string;
}

/**
 * Invitable friends: one row per player at their newest interaction, never yourself or anyone in
 * `exclude` (members), newest first, at most `limit`.
 */
export function pickInvitable(
  candidates: readonly Candidate[],
  selfId: string,
  exclude: ReadonlySet<string>,
  limit: number,
): Candidate[] {
  const latest = new Map<string, string>();
  for (const c of candidates) {
    if (c.id === selfId || exclude.has(c.id)) continue;
    const seen = latest.get(c.id);
    if (seen === undefined || new Date(c.at).getTime() > new Date(seen).getTime()) latest.set(c.id, c.at);
  }
  return [...latest.entries()]
    .map(([id, at]) => ({ id, at }))
    .sort((a, b) => {
      const t = new Date(b.at).getTime() - new Date(a.at).getTime();
      return t !== 0 ? t : a.id < b.id ? -1 : 1;
    })
    .slice(0, Math.max(0, limit));
}

export interface InvitableRow {
  id: string;
  name: string;
  avatar: string | null;
  /** Set when a pending invite from this league already exists. */
  inviteId: string | null;
}

/** Rows for the invite panel: players without a usable name are dropped. */
export function shapeInvitable(
  picks: readonly Candidate[],
  profiles: ReadonlyMap<string, { name: string | null; avatar: string | null }>,
  pendingByInvitee: ReadonlyMap<string, string>,
): InvitableRow[] {
  const rows: InvitableRow[] = [];
  for (const p of picks) {
    const prof = profiles.get(p.id);
    const name = prof?.name?.trim();
    if (!prof || !name) continue;
    rows.push({ id: p.id, name, avatar: prof.avatar, inviteId: pendingByInvitee.get(p.id) ?? null });
  }
  return rows;
}

export interface InvitationRow {
  id: string;
  leagueName: string;
  visibility: LeagueLevel;
  inviterName: string;
  createdAt: string;
}

/** My pending invitations: an invite whose league is gone is dropped; a missing inviter name becomes "A player". */
export function shapeInvitations(
  invites: readonly { id: string; leagueId: string; inviterId: string; createdAt: string }[],
  leagues: ReadonlyMap<string, { name: string; visibility: LeagueLevel }>,
  inviterNames: ReadonlyMap<string, string | null>,
): InvitationRow[] {
  const rows: InvitationRow[] = [];
  for (const i of invites) {
    const league = leagues.get(i.leagueId);
    if (!league) continue;
    rows.push({
      id: i.id,
      leagueName: league.name,
      visibility: league.visibility,
      inviterName: inviterNames.get(i.inviterId)?.trim() || "A player",
      createdAt: i.createdAt,
    });
  }
  return rows;
}

/** "Today", "Yesterday" or "N days ago" for an invitation; an unreadable date gives "Recently". */
export function invitedWhen(iso: string, now: Date): string {
  const at = new Date(iso).getTime();
  if (Number.isNaN(at)) return "Recently";
  const days = Math.max(0, Math.floor((now.getTime() - at) / DAY_MS));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

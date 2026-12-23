/**
 * League privacy tiers, UI side (spec 2026-11-20-league-privacy-tiers-design.md, slice C). Pure: labels,
 * help texts, the confirmation copy, the request states and the shapes the screens read. The server
 * decides every access (`leagueAccess`, slice A); nothing here widens what a viewer may see, and a
 * response with no `access` block is treated as closed (see `closedAccess`).
 */

import { REQUEST_COOLDOWN_DAYS, REQUEST_EXPIRY_DAYS } from "./limits";
import { acceptsRequests, isPublic } from "./visibility";

/** Stored values of `leagues.visibility`. */
export type LeagueVisibility = "invite_only" | "request" | "public";

export const LEAGUE_VISIBILITIES: readonly LeagueVisibility[] = ["invite_only", "request", "public"];

export function isLeagueVisibility(value: unknown): value is LeagueVisibility {
  return value === "invite_only" || value === "request" || value === "public";
}

/** UI names (spec section 2). "Private" is deliberately not a name: two of the levels are private. */
export const VISIBILITY_LABEL: Record<LeagueVisibility, string> = {
  invite_only: "Invite only",
  request: "By request",
  public: "Public",
};

/** Plain-language help under each level: what it lets in and what outsiders see. */
export const VISIBILITY_HELP: Record<LeagueVisibility, string> = {
  invite_only: "Only people you invite can join. Others see the name and the members.",
  request: "Anyone can ask to join; you decide. Others see the name and the members.",
  public: "Anyone with an account can join, see the standings, watch live games, chat and cheer.",
};

/** The viewer of a league page. */
export type LeagueViewer = "member" | "admin" | "outsider";

/** What the viewer may see and do on the page (the shape of `leagueAccess`, slice A). */
export interface LeagueAccessView {
  /** `all` members, or only those who show the league. */
  roster: "all" | "shown";
  standings: boolean;
  rulesetVisible: boolean;
  /** The Live now strip. */
  live: boolean;
  rail: boolean;
  chatSend: boolean;
  /** The action key for someone who is not a member. */
  joinKey: "none" | "request" | "join" | "leave";
}

/** A member and the admin see everything on the page; an outsider with no access block sees nothing extra. */
export function closedAccess(viewer: LeagueViewer): LeagueAccessView {
  const open = viewer !== "outsider";
  return {
    roster: open ? "all" : "shown",
    standings: open,
    rulesetVisible: open,
    live: open,
    rail: open,
    chatSend: open,
    joinKey: open ? "leave" : "none",
  };
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Everything the page needs beyond the classic detail, read defensively from the loader's answer. */
export interface DetailExtras {
  viewer: LeagueViewer;
  access: LeagueAccessView;
  /** Total members, including those who keep the league off their profile. Null when not sent. */
  memberCount: number | null;
  /** The viewer's own "show on my profile" choice; null when not a member or not sent. */
  showOnProfile: boolean | null;
  /** Outsiders may watch (public and confirmed by the admin). */
  railPublic: boolean;
  /** The viewer's own join request (outsider of a By request league), as `getLeagueDetail` answers it. */
  request: RequestState;
  /** Pending requests, for the league admin of a By request league; null otherwise. */
  pendingRequests: number | null;
}

/**
 * Reads the viewer-shaped detail (spec section 3) from whatever the loader returned. Unknown or missing
 * fields fall back to the closed, fail-safe value; `isMember` / `isAdmin` give the viewer when the
 * loader has no `viewer` field.
 */
export function detailExtras(data: unknown, fallback: { isMember: boolean; isAdmin: boolean }): DetailExtras {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const league = (d.league && typeof d.league === "object" ? d.league : {}) as Record<string, unknown>;
  const viewer: LeagueViewer =
    d.viewer === "admin" || d.viewer === "member" || d.viewer === "outsider"
      ? d.viewer
      : fallback.isAdmin
        ? "admin"
        : fallback.isMember
          ? "member"
          : "outsider";
  const base = closedAccess(viewer);
  const a = (d.access && typeof d.access === "object" ? d.access : null) as Record<string, unknown> | null;
  const access: LeagueAccessView = a
    ? {
        roster: a.roster === "all" ? "all" : a.roster === "shown" ? "shown" : base.roster,
        standings: bool(a.standings, base.standings),
        rulesetVisible: bool(a.rulesetVisible, base.rulesetVisible),
        live: bool(a.live, base.live),
        rail: bool(a.rail, base.rail),
        chatSend: bool(a.chatSend, base.chatSend),
        joinKey:
          a.joinKey === "none" || a.joinKey === "request" || a.joinKey === "join" || a.joinKey === "leave"
            ? a.joinKey
            : base.joinKey,
      }
    : base;
  const count = d.memberCount;
  const req = (d.request && typeof d.request === "object" ? d.request : {}) as Record<string, unknown>;
  const request: RequestState =
    req.kind === "pending" && typeof req.id === "string"
      ? { kind: "requested", requestId: req.id }
      : req.kind === "declined" && typeof req.until === "string"
        ? { kind: "declined", until: req.until }
        : { kind: "none" };
  return {
    viewer,
    access,
    memberCount: typeof count === "number" && Number.isFinite(count) ? count : null,
    showOnProfile: typeof d.showOnProfile === "boolean" ? d.showOnProfile : null,
    railPublic: typeof league.railPublic === "boolean" ? league.railPublic : false,
    request,
    pendingRequests: typeof d.pendingRequests === "number" ? d.pendingRequests : null,
  };
}

/** "12 members" / "1 member". */
export function memberCountLabel(count: number): string {
  return `${count} ${count === 1 ? "member" : "members"}`;
}

/**
 * The line under an outsider roster. Members who keep the league off their profile are not listed, so
 * the total can be larger than the list.
 */
export function rosterNote(total: number | null, listed: number): string {
  if (total === null) return "Only members who show this league are listed.";
  const hidden = Math.max(0, total - listed);
  if (total === 0) return "No members yet.";
  if (hidden === 0) return `${memberCountLabel(total)}.`;
  if (listed === 0) return `${memberCountLabel(total)}. Members choose whether their name shows here.`;
  return `${memberCountLabel(total)}, ${listed} shown. Members choose whether their name shows here.`;
}

// ---------------------------------------------------------------------------------------------
// Join requests (By request level)
// ---------------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/** One of my own requests, as `GET /api/join-requests` answers it. */
export interface MyJoinRequest {
  id: string;
  leagueId: string;
  leagueName: string;
  status: "pending" | "declined";
  createdAt: string;
  /** Not sent by `GET /api/join-requests`; only used for the fallback below. */
  decidedAt?: string | null;
  /** When a declined requester may ask again (the server sends it for a declined row). */
  cooldownUntil?: string | null;
}

/**
 * One waiting request, as the admin sees it (`GET /api/leagues/[id]/requests`): judged by name, picture,
 * member since and games played. No player id.
 */
export interface JoinRequestRow {
  id: string;
  createdAt: string;
  player: {
    name: string | null;
    avatar: string | null;
    /** profiles.created_at (ISO). */
    memberSince: string;
    gamesPlayed: number;
  };
}

export type RequestState =
  | { kind: "none" }
  | { kind: "requested"; requestId: string }
  | { kind: "declined"; until: string };

function time(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

/** When a declined request may be repeated. */
export function cooldownEnd(row: MyJoinRequest): number | null {
  const explicit = time(row.cooldownUntil);
  if (explicit !== null) return explicit;
  const decided = time(row.decidedAt);
  return decided === null ? null : decided + REQUEST_COOLDOWN_DAYS * DAY_MS;
}

/** The viewer's request state for one league: pending, declined and still cooling down, or free to ask. */
export function requestStateFor(rows: readonly MyJoinRequest[], leagueId: string, now: Date): RequestState {
  const row = rows.find((r) => r.leagueId === leagueId);
  if (!row) return { kind: "none" };
  if (row.status === "pending") {
    const created = time(row.createdAt);
    if (created !== null && now.getTime() - created >= REQUEST_EXPIRY_DAYS * DAY_MS) return { kind: "none" };
    return { kind: "requested", requestId: row.id };
  }
  const end = cooldownEnd(row);
  if (end !== null && end > now.getTime()) return { kind: "declined", until: new Date(end).toISOString() };
  return { kind: "none" };
}

/** "Ask again in 3 days" / "Ask again tomorrow" / "Ask again today". */
export function askAgainLabel(until: string, now: Date): string {
  const end = time(until);
  if (end === null) return "Ask again later";
  const days = Math.ceil((end - now.getTime()) / DAY_MS);
  if (days <= 0) return "Ask again today";
  if (days === 1) return "Ask again tomorrow";
  return `Ask again in ${days} days`;
}

/** What the non-member's key says and does at each level. `null` means no key. */
export type OutsiderKey =
  | { kind: "note"; text: string }
  | { kind: "request" }
  | { kind: "requested" }
  | { kind: "declined"; until: string }
  | { kind: "join" };

/** The action for an outsider: the level decides (the server enforces it), the request state refines it. */
export function outsiderKey(
  visibility: LeagueVisibility,
  joinKey: LeagueAccessView["joinKey"],
  state: RequestState,
): OutsiderKey {
  if (isPublic(visibility) || joinKey === "join") return { kind: "join" };
  if (!acceptsRequests(visibility) || joinKey === "none") return { kind: "note", text: "Invite only" };
  if (state.kind === "requested") return { kind: "requested" };
  if (state.kind === "declined") return { kind: "declined", until: state.until };
  return { kind: "request" };
}

// ---------------------------------------------------------------------------------------------
// Changing the level (admin settings)
// ---------------------------------------------------------------------------------------------

export type LevelChange = "same" | "toPublic" | "leavePublic" | "plain";

export function levelChange(from: LeagueVisibility, to: LeagueVisibility): LevelChange {
  if (from === to) return "same";
  if (to === "public") return "toPublic";
  if (from === "public") return "leavePublic";
  return "plain";
}

export interface ConfirmCopy {
  title: string;
  lines: string[];
  confirm: string;
  cancel: string;
}

export const GO_PUBLIC_COPY: ConfirmCopy = {
  title: "Make this league Public?",
  lines: [
    "Anyone with an account will be able to see your standings, join, watch your live games, chat and cheer.",
    "Tables with a guest seated cannot be watched.",
    "Join requests that are waiting close; those players see a Join key instead.",
  ],
  confirm: "Make it Public",
  cancel: "Keep it as it is",
};

export function leavePublicCopy(to: Exclude<LeagueVisibility, "public">): ConfirmCopy {
  return {
    title: `Switch this league to ${VISIBILITY_LABEL[to]}?`,
    lines: [
      "People who joined stay members.",
      "Outsiders who are watching now lose access at once.",
      "The invite code changes: the old one stops working, and you can share the new one.",
      to === "invite_only"
        ? "Open join requests close."
        : "Players can then ask to join and you decide.",
    ],
    confirm: `Switch to ${VISIBILITY_LABEL[to]}`,
    cancel: "Keep it Public",
  };
}

export const RAIL_PUBLIC_COPY: ConfirmCopy = {
  title: "Let anyone watch your live games?",
  lines: [
    "This league is Public. Players with an account can already see your standings and join.",
    "If you say yes, they can also watch your live games, chat and send emotes. They never see hidden cards.",
    "A table with a guest seated cannot be watched. You can switch to a private level any time to stop it.",
  ],
  confirm: "Yes, let them watch",
  cancel: "Not now",
};

/** A fixed, short line for the "this league just changed" case; the member banner reads it. */
export function levelChangedBanner(to: LeagueVisibility): string {
  return `This league is now ${VISIBILITY_LABEL[to]}.`;
}

// ---------------------------------------------------------------------------------------------
// The leagues listed on a profile
// ---------------------------------------------------------------------------------------------

/** One league on a profile: name and level only (spec 5.5). */
export interface ProfileLeague {
  id: string;
  name: string;
  level: LeagueVisibility;
}

/** Reads `data.leagues` defensively; a bad or missing list is an empty one. At most 25, as the server caps it. */
export function profileLeaguesOf(data: unknown): ProfileLeague[] {
  const list = data && typeof data === "object" ? (data as { leagues?: unknown }).leagues : undefined;
  if (!Array.isArray(list)) return [];
  const out: ProfileLeague[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const { id, name, level } = item as Record<string, unknown>;
    if (typeof id === "string" && typeof name === "string" && isLeagueVisibility(level)) out.push({ id, name, level });
    if (out.length === 25) break;
  }
  return out;
}

/** One of my own leagues with its profile choice (`/api/leagues/mine`, account page). */
export interface MyProfileLeague {
  id: string;
  name: string;
  visibility: LeagueVisibility;
  showOnProfile: boolean;
}

/** My leagues that carry a profile choice. Rows without one are left out, so an older answer shows nothing. */
export function myProfileLeaguesOf(data: unknown): MyProfileLeague[] {
  const list = data && typeof data === "object" ? (data as { leagues?: unknown }).leagues : undefined;
  if (!Array.isArray(list)) return [];
  const out: MyProfileLeague[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const { id, name, visibility, showOnProfile } = item as Record<string, unknown>;
    if (typeof id === "string" && typeof name === "string" && isLeagueVisibility(visibility) && typeof showOnProfile === "boolean") {
      out.push({ id, name, visibility, showOnProfile });
    }
  }
  return out;
}

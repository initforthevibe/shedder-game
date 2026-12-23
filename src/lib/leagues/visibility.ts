// The ONE place that knows what each league level shows to each viewer (league privacy tiers,
// spec 2026-11-20). `getLeagueDetail`, the leaderboard route, the join routes and the pages all ask
// `leagueAccess`; no route compares a visibility to a literal by hand (a static test enforces it).
// Pure: no React, Supabase or Next imports.

export const LEAGUE_LEVELS = ["invite_only", "request", "public"] as const;
export type LeagueLevel = (typeof LEAGUE_LEVELS)[number];

/** The level a league must have for anyone with an account to join, see standings and watch. */
export const PUBLIC_LEVEL: LeagueLevel = "public";
/** The level whose outsiders may ask to join. */
export const REQUEST_LEVEL: LeagueLevel = "request";

/**
 * A stored value as a level. Anything unknown (an older or newer row) counts as `invite_only`, the
 * strictest level, so a surprise never opens anything.
 */
export function levelOf(value: unknown): LeagueLevel {
  return value === "public" || value === "request" || value === "invite_only" ? value : "invite_only";
}

/** True only for a request body or stored value that is exactly one of the three levels. */
export function isLevel(value: unknown): value is LeagueLevel {
  return value === "public" || value === "request" || value === "invite_only";
}

export function isPublic(value: unknown): boolean {
  return levelOf(value) === PUBLIC_LEVEL;
}

/** Outsiders may press "Request to join". */
export function acceptsRequests(value: unknown): boolean {
  return levelOf(value) === REQUEST_LEVEL;
}

/** Outsiders may join with one tap (`POST /api/leagues/[id]/join`). */
export function allowsFreeJoin(value: unknown): boolean {
  return isPublic(value);
}

export type LeagueViewer = "admin" | "member" | "outsider";

export function viewerOf(isMember: boolean, isAdmin: boolean): LeagueViewer {
  if (isAdmin) return "admin";
  return isMember ? "member" : "outsider";
}

export type RailPublicAt = string | Date | null | undefined;

/** True when outsiders may use the rail: a Public league whose admin confirmed (`rail_public_at`). */
export function railPublicOf(value: unknown, railPublicAt: RailPublicAt): boolean {
  return isPublic(value) && railPublicAt !== null && railPublicAt !== undefined && railPublicAt !== "";
}

export type JoinKey = "leave" | "none" | "request" | "join";

export interface LeagueAccess {
  level: LeagueLevel;
  /** Outsiders may use the rail of this league (Public and confirmed). Members have the rail regardless. */
  railPublic: boolean;
  /** "all": every member; "shown": only members who show the league on their profile (plus the count). */
  roster: "all" | "shown";
  standings: boolean;
  rulesetVisible: boolean;
  /** The "Live now" strip. */
  live: boolean;
  /** The rail view and rail chat read. */
  rail: boolean;
  /** Rail chat and emotes may be sent (outsiders also need the account-age gate, checked elsewhere). */
  chatSend: boolean;
  joinKey: JoinKey;
  /** The join code is shown (league admin). */
  inviteCode: boolean;
  /** Settings card and request queue (league admin). */
  manage: boolean;
  /** A league game may be started (members). */
  start: boolean;
}

/**
 * What a viewer gets of a league. `visibility` is the stored value (unknown values count as
 * `invite_only`), `railPublicAt` the admin's confirmation that outsiders may watch.
 *
 *   member / admin   everything, at every level (the rail still follows the host's switch)
 *   outsider         invite_only: name and the members who show the league; no join key
 *                    request:     the same, plus "Request to join"
 *                    public:      everything except the join code; one-tap Join; live strip, rail
 *                                 and rail chat only when `railPublicAt` is set
 */
export function leagueAccess(visibility: unknown, railPublicAt: RailPublicAt, viewer: LeagueViewer): LeagueAccess {
  const level = levelOf(visibility);
  const railPublic = railPublicOf(level, railPublicAt);
  if (viewer !== "outsider") {
    return {
      level,
      railPublic,
      roster: "all",
      standings: true,
      rulesetVisible: true,
      live: true,
      rail: true,
      chatSend: true,
      joinKey: viewer === "member" ? "leave" : "none",
      inviteCode: viewer === "admin",
      manage: viewer === "admin",
      start: true,
    };
  }
  const open = level === PUBLIC_LEVEL;
  return {
    level,
    railPublic,
    roster: open ? "all" : "shown",
    standings: open,
    rulesetVisible: open,
    live: railPublic,
    rail: railPublic,
    chatSend: railPublic,
    joinKey: open ? "join" : level === REQUEST_LEVEL ? "request" : "none",
    inviteCode: false,
    manage: false,
    start: false,
  };
}

export type LevelTransition = "none" | "to_public" | "from_public" | "private_switch";

/** How a change of level affects outsiders: opening, closing, or a switch between the two private levels. */
export function levelTransition(from: unknown, to: unknown): LevelTransition {
  const a = levelOf(from);
  const b = levelOf(to);
  if (a === b) return "none";
  if (b === PUBLIC_LEVEL) return "to_public";
  if (a === PUBLIC_LEVEL) return "from_public";
  return "private_switch";
}

/** The confirmation a transition needs: going Public and leaving Public both ask first. */
export function confirmationFor(transition: LevelTransition): "public" | "downgrade" | null {
  if (transition === "to_public") return "public";
  if (transition === "from_public") return "downgrade";
  return null;
}

/** What the confirmation sheet lists (codes, not copy: the UI owns the words). */
export function effectsFor(transition: LevelTransition): string[] {
  if (transition === "to_public") {
    return ["standings_open", "live_games_open", "anyone_can_join", "pending_requests_closed"];
  }
  if (transition === "from_public") {
    return ["members_stay", "outsiders_lose_access", "join_code_changes"];
  }
  return [];
}

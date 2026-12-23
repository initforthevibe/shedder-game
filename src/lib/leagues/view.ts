/** Pure view helpers for the league screens: labels, leaderboard rows, friendly error copy. */
import { ordinal } from "@/lib/ordinal";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { TABLE_LEVEL_LABEL, type TableLevel } from "@/lib/game/tableLevel";

export { ordinal };

export type Period = "month" | "year";

/** The periods the leaderboard API understands, in switch order. */
export const PERIODS: readonly Period[] = ["month", "year"];

export function periodTabLabel(period: Period): string {
  return period === "year" ? "This year" : "This month";
}

/** "November 2026" or "2026", in UTC like the API's window; "" for a bad date. */
export function periodLabel(period: Period, since: string): string {
  const d = new Date(since);
  if (Number.isNaN(d.getTime())) return "";
  if (period === "year") return String(d.getUTCFullYear());
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export interface RulesetSummary {
  /** Standard, Advanced, or a custom table ("custom"). */
  preset: "basic" | "sa" | "custom";
  /** The saved ruleset's name, when the league was set up from one. Absent in older payloads. */
  name?: string;
  deckCount: 1 | 2;
  turnSeconds: number;
  /** Absent in older payloads. */
  level?: TableLevel;
}

/** Chip labels for a ruleset. The deck count is never shown: every game is one deck. */
export function rulesetChips(ruleset: RulesetSummary): string[] {
  return [
    ruleset.name ?? (ruleset.preset === "sa" ? "Advanced rules" : ruleset.preset === "custom" ? "Custom rules" : "Standard rules"),
    ruleset.turnSeconds > 0 ? `${ruleset.turnSeconds} s timer` : "No timer",
    ...(ruleset.level ? [TABLE_LEVEL_LABEL[ruleset.level]] : []),
  ];
}

export interface LeaderboardRow {
  profileId: string;
  displayName: string | null;
  avatar: string | null;
  points: number;
  games: number;
  wins: number;
  shitheadCount: number;
  /** Server rank (shared when tied, see ranking.ts). Missing in an old cached response. */
  rank?: number;
  /** True when another row shares this rank. Missing in an old cached response. */
  tied?: boolean;
}

export interface LeaderboardRowView {
  profileId: string;
  rank: number;
  tied: boolean;
  /** Spoken form of the rank: "Rank 2" or "Tied for 2nd". */
  rankSpoken: string;
  name: string;
  avatar: string | null;
  points: number;
  games: number;
  wins: number;
  shitheadCount: number;
  isMe: boolean;
  /** Rank 1, so every player sharing first place gets the gold row. */
  isFirst: boolean;
}

/** The API sends rows sorted with their rank and tied flag; the client never recomputes positions. */
export function buildLeaderboardRows(
  rows: LeaderboardRow[],
  currentUserId: string,
): LeaderboardRowView[] {
  // An old cached response (mid-deploy) has no rank: fall back to the position, not tied.
  return rows.map((r, i) => {
    const rank = r.rank ?? i + 1;
    const tied = r.rank === undefined ? false : (r.tied ?? false);
    return {
      profileId: r.profileId,
      rank,
      tied,
      rankSpoken: tied ? `Tied for ${ordinal(rank)}` : `Rank ${rank}`,
      name: playerNameOrRemoved(r.displayName),
      avatar: r.avatar,
      points: r.points,
      games: r.games,
      wins: r.wins,
      shitheadCount: r.shitheadCount,
      isMe: r.profileId === currentUserId,
      isFirst: rank === 1,
    };
  });
}

/** The tie-break rule and what a count covers, shown under the leaderboard. */
export const TIE_BREAK_LINE =
  "Level on points? Fewer shithead finishes wins, then more wins, then fewer games. Still level means a shared rank.";

export function periodCountsLine(period: Period): string {
  return period === "year" ? "Counts cover the whole year." : "Counts reset each month.";
}

export type LeagueAction =
  | "load"
  | "join"
  | "joinCode"
  | "create"
  | "start"
  | "leaderboard"
  | "invite"
  | "invitable"
  | "withdraw"
  | "invitations"
  | "respond"
  | "declineAll"
  | "find"
  | "inviteEmail"
  | "request"
  | "withdrawRequest"
  | "myRequests"
  | "requests"
  | "decideRequest"
  | "setLevel"
  | "showOnProfile";

/** Which cap a 409 meant (the routes send fixed texts, see joinFailureStatus and the invite routes). */
export type CapKind = "full" | "membershipLimit" | "createLimit" | "pendingCap";

/** The cap a response body names, or null. Only these fixed texts count; anything else is ignored. */
export function capKindOf(body: unknown): CapKind | null {
  const text = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  if (text === "league is full") return "full";
  if (text === "too many leagues joined") return "membershipLimit";
  if (text === "too many leagues created") return "createLimit";
  if (text === "too many pending invites") return "pendingCap";
  return null;
}

const CAP_MESSAGE: Record<CapKind, string> = {
  full: "That league is full. A league holds at most 100 players.",
  membershipLimit: "You are in the most leagues one player can be in (25).",
  createLimit: "You have created the most leagues one player can have (10).",
  pendingCap: "This league already has 50 invitations waiting. Wait for answers or withdraw some.",
};

const FALLBACK: Record<LeagueAction, string> = {
  load: "Could not load the leagues. Try again in a moment.",
  join: "Could not join that league. Try again in a moment.",
  joinCode: "Could not join with that code. Try again in a moment.",
  create: "Could not create the league. Try again in a moment.",
  start: "Could not start a game. Try again in a moment.",
  leaderboard: "Could not load the leaderboard. Try again in a moment.",
  invite: "Could not send that invitation. Try again in a moment.",
  invitable: "Could not load your friends. Try again in a moment.",
  withdraw: "Could not withdraw that invitation. Try again in a moment.",
  invitations: "Could not load your invitations. Try again in a moment.",
  respond: "Could not answer that invitation. Try again in a moment.",
  declineAll: "Could not decline your invitations. Try again in a moment.",
  find: "Could not search for players. Try again in a moment.",
  inviteEmail: "Could not send that invitation. Try again in a moment.",
  request: "Could not send your request. Try again in a moment.",
  withdrawRequest: "Could not withdraw that request. Try again in a moment.",
  myRequests: "Could not load your requests. Try again in a moment.",
  requests: "Could not load the join requests. Try again in a moment.",
  decideRequest: "Could not answer that request. Try again in a moment.",
  setLevel: "Could not change who can join. Try again in a moment.",
  showOnProfile: "Could not save that choice. Try again in a moment.",
};

/** Fixed copy for the 409 `code`s of the privacy routes (spec section 6). Server text is never shown. */
const REQUEST_CODE_MESSAGE: Record<string, string> = {
  use_join: "This league is now public. Join it directly.",
  cooldown: "Your last request was declined. You can ask again in a few days.",
  too_many_requests: "You have 10 requests waiting. Wait for answers or withdraw one.",
  request_limit: "This league has a lot of requests waiting right now. Try again later.",
};

/** Fixed, friendly copy per action and HTTP status. Server error text is never shown. */
export function leagueErrorMessage(
  action: LeagueAction,
  status: number | "network",
  cap: CapKind | null = null,
  code: string | null = null,
): string {
  if (status === "network") return "Could not reach the server. Check your connection and try again.";
  if (status === 401) return "Your sign-in ran out. Sign in again and retry.";
  if (status === 429) return "Too many tries. Wait a minute and try again.";
  if (action === "decideRequest" && status === 409) {
    if (cap === "full") return "This league is full. A league holds at most 100 players.";
    if (cap === "membershipLimit") return "This player is in too many leagues to join this one.";
  }
  if (action === "request") {
    if (status === 409 && code && REQUEST_CODE_MESSAGE[code]) return REQUEST_CODE_MESSAGE[code];
    if (status === 404) return "This league is not taking requests. Ask a member for an invitation.";
  }
  if ((action === "withdrawRequest" || action === "decideRequest") && status === 404) {
    return "That request is no longer there. Reload the page.";
  }
  if ((action === "requests" || action === "setLevel") && status === 404) {
    return "Only the league admin can do that.";
  }
  if (action === "setLevel" && status === 422) return "Pick Invite only, By request or Public.";
  if (action === "setLevel" && status === 403) return "That did not come from this site. Reload the page and try again.";
  if (action === "showOnProfile" && status === 404) return "You are not a member of that league.";
  if (status === 409 && cap) return CAP_MESSAGE[cap];
  if (action === "invite" && status === 404) {
    return "That player can not be invited right now.";
  }
  if (action === "find" && status === 422) return "Type at least 2 characters of the exact player name.";
  if (action === "find" && status === 404) return "That league could not be found.";
  if (action === "inviteEmail" && status === 422) return "Check the email address and try again.";
  if (action === "inviteEmail" && status === 404) return "That league could not be found.";
  if ((action === "withdraw" || action === "respond") && status === 404) {
    return "That invitation is no longer there. Reload the page.";
  }
  if (action === "joinCode" && (status === 404 || status === 422)) {
    return "No league uses that code. Check it and try again.";
  }
  if (action === "join" && (status === 403 || status === 404)) return "This league is not open to join. Ask for an invite or its code.";
  if (action === "create" && status === 422) {
    return "Check the league name: it needs 1-40 characters.";
  }
  if ((action === "join" || action === "start" || action === "leaderboard") && status === 404) {
    return "That league could not be found.";
  }
  if (action === "start" && status === 403) return "Only members can start a league game.";
  return FALLBACK[action];
}

/** Invite codes are 12 lowercase hex characters (migration 0001: encode(gen_random_bytes(6), 'hex')). */
export const INVITE_CODE_LENGTH = 12;

/** Trim, lowercase, keep only 0-9 and a-f, cap at 12. Safe for pasted codes with spaces or dashes. */
export function normaliseInviteCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^0-9a-f]/g, "")
    .slice(0, INVITE_CODE_LENGTH);
}

/** Read a response as JSON, or null when the body is not JSON (a 504 HTML page, an empty body). */
export async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

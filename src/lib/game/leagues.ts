import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";
import { tableLevel, type TableLevel } from "./tableLevel";
import { cleanRulesetName, rulesetChoiceOf } from "./customRuleset";
import { isUuid } from "@/lib/realtime/topics";
import { leagueAccess, levelOf, viewerOf, type LeagueAccess, type LeagueLevel, type LeagueViewer } from "@/lib/leagues/visibility";
import { countPendingRequests, myRequestState } from "@/lib/leagues/requestsLoad";
import type { RequestState } from "@/lib/leagues/requests";

export async function isMember(
  db: SupabaseClient, leagueId: string, profileId: string,
): Promise<boolean> {
  const { data } = await db
    .from("league_members")
    .select("profile_id")
    .eq("league_id", leagueId)
    .eq("profile_id", profileId)
    .maybeSingle();
  return !!data;
}

export interface RulesetSummary {
  /** Standard, Advanced, or a custom table ("custom"). */
  preset: "basic" | "sa" | "custom";
  /** The saved ruleset's name, when the league was set up from one. Absent in older payloads. */
  name?: string;
  deckCount: 1 | 2;
  turnSeconds: number;
  /** Beginner or Expert (the no-safety-net house rule). */
  level: TableLevel;
}

/** Derive a small human summary from a stored RuleConfig (jsonb). */
export function rulesetSummary(ruleset: {
  deckCount: 1 | 2;
  cards: object;
  powers?: object;
  jokers?: number;
  timers: { turnMs: number };
  prison?: object | null;
  name?: unknown;
}): RulesetSummary {
  // Old stored rulesets (switches) and new ones (powers) both read through the engine helpers.
  const choice = rulesetChoiceOf(ruleset as Parameters<typeof rulesetChoiceOf>[0]);
  const name = typeof ruleset.name === "string" ? cleanRulesetName(ruleset.name) : "";
  return {
    preset: choice === "advanced" ? "sa" : choice === "custom" ? "custom" : "basic",
    ...(name ? { name } : {}),
    deckCount: ruleset.deckCount,
    turnSeconds: Math.round((ruleset.timers?.turnMs ?? 0) / 1000),
    level: tableLevel(ruleset),
  };
}

export interface LeagueMemberView {
  profileId: string | null;
  displayName: string | null;
  avatar: string | null;
  role: string;
}

export interface LeagueDetailView {
  league: {
    id: string;
    name: string;
    visibility: LeagueLevel;
    /** Null for an outsider who may not see the ruleset (Invite only and By request leagues). */
    ruleset: Record<string, unknown> | null;
    rulesetSummary: RulesetSummary | null;
    /** Null for an outsider of a non-public league (the admin shows only through the roster). */
    adminId: string | null;
    inviteCode: string | null;
    /** Outsiders may watch live games (Public and confirmed by the admin). */
    railPublic: boolean;
    /** Public league the admin has not yet confirmed for outsiders (drives the one-time banner). */
    railConfirmPending: boolean;
  };
  /** Viewer-filtered: an outsider of a non-public league sees only members who show the league. */
  members: LeagueMemberView[];
  /** All members, whatever the roster shows. */
  memberCount: number;
  viewer: LeagueViewer;
  access: LeagueAccess;
  isMember: boolean;
  isAdmin: boolean;
  /** The viewer's own "show on my profile" setting (members only, else null). */
  showOnProfile: boolean | null;
  /** The viewer's own join request (outsiders of a By request league, else null). */
  request: RequestState | null;
  /** Pending join requests (the league admin only, else null). */
  pendingRequests: number | null;
}

/** Never 403: an unknown or malformed id is 404; everyone else gets the viewer-shaped body. */
export type LeagueDetailResult =
  | { status: 200; data: LeagueDetailView }
  | { status: 404 | 500 };

/**
 * Shared league-detail loader used by BOTH the API route and the server pages, so the page never
 * has to HTTP-fetch its own API. What each viewer gets of each level comes from `leagueAccess`
 * (src/lib/leagues/visibility.ts), the only place that knows. The invite code goes to the admin only.
 */
export async function getLeagueDetail(
  db: SupabaseClient,
  leagueId: string,
  viewerId: string,
): Promise<LeagueDetailResult> {
  if (!isUuid(leagueId)) return { status: 404 };
  const { data: league, error } = await db
    .from("leagues")
    .select("id, name, visibility, ruleset, admin_id, invite_code, rail_public_at")
    .eq("id", leagueId)
    .maybeSingle();
  if (error || !league) return { status: 404 };

  const { data: memberRows, error: membersError } = await db
    .from("league_members")
    .select("role, joined_at, show_on_profile, profile_id, profile:profiles(id, display_name, avatar, avatar_upload_status, avatar_upload_token)")
    .eq("league_id", leagueId)
    .order("joined_at", { ascending: true });
  if (membersError) return { status: 500 };

  const rows = memberRows ?? [];
  const mine = rows.find((row) => row.profile_id === viewerId);
  const memberOf = !!mine;
  const isAdmin = league.admin_id === viewerId;
  const viewer = viewerOf(memberOf, isAdmin);
  const access = leagueAccess(league.visibility, league.rail_public_at, viewer);

  const members: LeagueMemberView[] = rows
    .filter((row) => access.roster === "all" || row.show_on_profile === true)
    .map((row) => {
      const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
      return {
        profileId: profile?.id ?? null,
        displayName: profile?.display_name ?? null,
        avatar: profile ? shownAvatar(profile) : null,
        role: row.role,
      };
    });

  const level = access.level;
  const [request, pendingRequests] = await Promise.all([
    viewer === "outsider" && access.joinKey === "request" ? myRequestState(db, leagueId, viewerId) : Promise.resolve(null),
    access.manage && level === "request" ? countPendingRequests(db, leagueId) : Promise.resolve(null),
  ]);

  return {
    status: 200,
    data: {
      league: {
        id: league.id,
        name: league.name,
        visibility: levelOf(league.visibility),
        ruleset: access.rulesetVisible ? league.ruleset : null,
        rulesetSummary: access.rulesetVisible ? rulesetSummary(league.ruleset) : null,
        adminId: access.rulesetVisible || memberOf ? league.admin_id : null,
        inviteCode: access.inviteCode ? league.invite_code : null,
        railPublic: access.railPublic,
        railConfirmPending: access.manage && level === "public" && !access.railPublic,
      },
      members,
      memberCount: rows.length,
      viewer,
      access,
      isMember: memberOf,
      isAdmin,
      showOnProfile: mine ? mine.show_on_profile === true : null,
      request,
      pendingRequests,
    },
  };
}

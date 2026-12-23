// The lobby's one-line notice about watching (spec 2.1) and the words the host switch and the table
// menu use: every player at a league table is told BEFORE the deal who can watch. The answer depends
// on the league's level, not on the host switch alone:
//   - members only: Invite only and By request leagues, and a Public league before its admin
//     confirmed outsider watching;
//   - members and signed-in players: a Public league with `rail_public_at` set;
//   - nobody: the host switched it off, or a player who is not a league member sits at the table
//     (the server only lets a game on the rail when EVERY seated player is a member).
// Pure copy and rules: no React, no Supabase.

import { levelOf, railPublicOf, type LeagueLevel, type RailPublicAt } from "@/lib/leagues/visibility";

/** Who may watch when the table can be watched at all. */
export type RailAudience = "members" | "signedIn";

/** What the lobby notice says. */
export type RailNoticeState = RailAudience | "off" | "blocked";

/**
 * What the room page tells the lobby about its league (read server-side with the service client after
 * the membership check; only ever sent to seated players).
 */
export interface RoomLeagueRail {
  /** `rooms.rail_enabled`: the host's switch. */
  railEnabled: boolean;
  /** The league's level. */
  level: LeagueLevel;
  /** A Public league whose admin confirmed outsider watching (`rail_public_at` set). */
  outsidersWatch: boolean;
  /** Some seated player is not a member of the league, so this game cannot be watched. */
  outsiderSeated: boolean;
}

/** Builds the league info from stored values; an unknown level counts as the strictest one. */
export function roomLeagueRailOf(input: {
  railEnabled: boolean;
  visibility: unknown;
  railPublicAt: RailPublicAt;
  outsiderSeated: boolean;
}): RoomLeagueRail {
  return {
    railEnabled: input.railEnabled,
    level: levelOf(input.visibility),
    outsidersWatch: railPublicOf(input.visibility, input.railPublicAt),
    outsiderSeated: input.outsiderSeated,
  };
}

export function railAudience(league: Pick<RoomLeagueRail, "outsidersWatch">): RailAudience {
  return league.outsidersWatch ? "signedIn" : "members";
}

/** The notice state of a league table. Off wins, then a stranger at the table, then the audience. */
export function railStateOf(league: RoomLeagueRail): RailNoticeState {
  if (!league.railEnabled) return "off";
  if (league.outsiderSeated) return "blocked";
  return railAudience(league);
}

/** True when this table's game can be put on the rail: the switch is on and everyone seated is a member. */
export function railWatchable(league: RoomLeagueRail): boolean {
  const state = railStateOf(league);
  return state === "members" || state === "signedIn";
}

export function railNotice(state: RailNoticeState): string {
  switch (state) {
    case "members":
      return "Only league members can watch this table";
    case "signedIn":
      return "League members and signed-in players can watch this table";
    case "blocked":
      return "This table can't be watched: someone here isn't in the league";
    case "off":
      return "Watching is off";
  }
}

/** The label of the host's switch. */
export function railSwitchLabel(audience: RailAudience): string {
  return audience === "signedIn" ? "Members and signed-in players can watch" : "League members can watch";
}

/** The line under the host's switch. `on` is the switch, `outsiderSeated` a stranger at the table. */
export function railSwitchHint(on: boolean, audience: RailAudience, outsiderSeated: boolean): string {
  if (!on) return "Off: nobody can watch this table.";
  const who =
    audience === "signedIn"
      ? "Members of this league and signed-in players can watch the game live."
      : "Only members of this league can watch the game live.";
  const sees = " They see the table and the names and pictures at it, never anyone's hidden cards.";
  return outsiderSeated
    ? `${who}${sees} Someone seated here isn't in the league, so this game can't be watched.`
    : `${who}${sees}`;
}

/** The line in the table menu, above the Rail chat switch (players of a watchable table only). */
export function railMenuHint(audience: RailAudience): string {
  const who = audience === "signedIn" ? "League members and signed-in players" : "League members";
  return `${who} can watch this table. Turn this on to see what they say in a Rail tab of the chat.`;
}

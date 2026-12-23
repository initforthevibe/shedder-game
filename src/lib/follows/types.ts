import type { LevelProgress } from "@/lib/achievements/xp";

/** Followers and following counts. */
export interface FollowCounts {
  following: number;
  followers: number;
}

/** One row of the Friends screen. `level` is null when it could not be worked out. */
export interface FriendRow {
  id: string;
  name: string;
  /** The picture value `Avatar` draws (`shownAvatar`). */
  avatar: string | null;
  level: number | null;
  /** The viewer follows this player. */
  iFollow: boolean;
  /** This player follows the viewer. */
  followsMe: boolean;
  /** When the follow happened (ISO). */
  since: string;
}

export interface FriendsPage {
  rows: FriendRow[];
  /** The `before` cursor for the next page, or null at the end. */
  next: string | null;
}

/** A recent co-player the viewer does not follow yet. */
export interface Suggestion {
  id: string;
  name: string;
  avatar: string | null;
  /** The finish time of the latest game they shared (ISO). */
  lastPlayedAt: string;
}

/** "You vs them", from the finished games both players are in. */
export interface HeadToHead {
  games: number;
  yourWins: number;
  theirWins: number;
  /** Games where you finished ahead of them / they finished ahead of you. */
  aheadYou: number;
  aheadThem: number;
  leader: "you" | "them" | "even";
}

/** One league on a profile: name and level only (no standings, role or member count). */
export interface ProfileLeague {
  id: string;
  name: string;
  level: "invite_only" | "request" | "public";
}

/** Everything `/players/[id]` shows. Aggregates only: no ids but the player's own. */
export interface PlayerProfileData {
  id: string;
  name: string;
  avatar: string | null;
  /** profiles.created_at (ISO). */
  memberSince: string;
  iFollow: boolean;
  followsMe: boolean;
  counts: FollowCounts;
  stats: {
    games: number;
    wins: number;
    /** Whole percent, or null with no games. */
    winRate: number | null;
    shitheads: number;
    level: LevelProgress;
    winStreak: { current: number; best: number };
    dayStreak: { current: number; best: number };
  };
  achievements: { id: string; name: string; earnedAt: string | null; count: number }[];
  awards: { month: string; kind: "monthWin" | "shitheadOfMonth" }[];
  /** Null when there are no shared finished games. */
  vsYou: HeadToHead | null;
  /** Leagues the player shows on their profile (privacy tiers), at most 25. Absent in older payloads. */
  leagues?: ProfileLeague[];
}

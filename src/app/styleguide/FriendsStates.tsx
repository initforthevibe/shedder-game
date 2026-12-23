"use client";

import { FollowKey } from "@/components/friends/FollowKey";
import { FriendsSectionView } from "@/components/friends/FriendsSectionView";
import { FriendsView, type ListState } from "@/components/friends/FriendsView";
import { PlayerProfileView } from "@/components/friends/PlayerProfileView";
import type { FriendRow, PlayerProfileData, Suggestion } from "@/lib/follows/types";

/** Followers and following (DEV-580), every view with sample props. No requests. */

const noop = () => {};
const NONE: ReadonlySet<string> = new Set();

const ROWS: FriendRow[] = [
  { id: "a", name: "Mara", avatar: "frog", level: 7, iFollow: true, followsMe: true, since: "2026-11-10T12:00:00Z" },
  { id: "b", name: "Kit", avatar: "punk", level: 3, iFollow: false, followsMe: true, since: "2026-11-02T12:00:00Z" },
  { id: "c", name: "Jo", avatar: "granny", level: 12, iFollow: true, followsMe: false, since: "2026-10-20T12:00:00Z" },
];

const SUGGESTIONS: Suggestion[] = [
  { id: "d", name: "Barnacle Bill", avatar: "sailor", lastPlayedAt: "2026-11-17T20:00:00Z" },
  { id: "e", name: "Tweaker", avatar: "tweaker", lastPlayedAt: "2026-11-05T20:00:00Z" },
];

const PROFILE: PlayerProfileData = {
  id: "p",
  name: "Mara",
  avatar: "frog",
  memberSince: "2026-03-14T09:30:00Z",
  iFollow: false,
  followsMe: true,
  counts: { following: 14, followers: 9 },
  stats: {
    games: 42,
    wins: 17,
    winRate: 40,
    shitheads: 6,
    level: { level: 5, xp: 880, into: 130, span: 410, fraction: 0.32 },
    winStreak: { current: 2, best: 4 },
    dayStreak: { current: 3, best: 5 },
  },
  achievements: [
    { id: "monthWin", name: "Winner of the month", earnedAt: "2026-11-01T00:00:00Z", count: 2 },
    { id: "regular", name: "Regular", earnedAt: "2026-10-02T20:00:00Z", count: 1 },
    { id: "firstWin", name: "First blood", earnedAt: "2026-03-20T20:00:00Z", count: 1 },
  ],
  awards: [
    { month: "2026-10", kind: "monthWin" },
    { month: "2026-09", kind: "shitheadOfMonth" },
  ],
  vsYou: { games: 11, yourWins: 3, theirWins: 5, aheadYou: 4, aheadThem: 7, leader: "them" },
};

const OK = (rows: FriendRow[], next: string | null = null): ListState => ({ kind: "ok", rows, next, loadingMore: false, moreError: false });

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="m-0">
      <figcaption className="mb-2 font-ft-body text-[13px] font-bold text-ft-text/70">{label}</figcaption>
      <div className="mx-auto max-w-[375px] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-5 text-ft-ink shadow-[5px_6px_0_#0d0624]">
        {children}
      </div>
    </figure>
  );
}

export function FriendsStates() {
  const lists = (following: ListState, followers: ListState) => ({ following, followers });
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
      <Frame label="Friends screen, Following">
        <FriendsView tab="following" onTab={noop} lists={lists(OK(ROWS.filter((r) => r.iFollow), "2026-10-20T12:00:00Z"), OK(ROWS))} busyIds={NONE} notice={null} onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Friends screen, Followers (follow back keys)">
        <FriendsView tab="followers" onTab={noop} lists={lists(OK([]), OK(ROWS.filter((r) => r.followsMe)))} busyIds={new Set(["b"])} notice={null} onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Empty (Following)">
        <FriendsView tab="following" onTab={noop} lists={lists(OK([]), OK([]))} busyIds={NONE} notice={null} onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Empty (Followers)">
        <FriendsView tab="followers" onTab={noop} lists={lists(OK([]), OK([]))} busyIds={NONE} notice={null} onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Loading">
        <FriendsView tab="following" onTab={noop} lists={lists({ kind: "loading" }, { kind: "loading" })} busyIds={NONE} notice={null} onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Could not load, and a follow notice">
        <FriendsView tab="followers" onTab={noop} lists={lists({ kind: "loading" }, { kind: "error" })} busyIds={NONE} notice="That did not work. Try again in a moment." onToggle={noop} onRetry={noop} onLoadMore={noop} />
      </Frame>
      <Frame label="Account page: Friends section">
        <FriendsSectionView counts={{ following: 14, followers: 9 }} suggestions={{ kind: "ok", suggestions: SUGGESTIONS }} followed={new Set(["e"])} busyIds={NONE} notice={null} onToggle={noop} />
      </Frame>
      <Frame label="Account page: nobody new, counts failed">
        <FriendsSectionView counts={null} suggestions={{ kind: "ok", suggestions: [] }} followed={NONE} busyIds={NONE} notice={null} onToggle={noop} />
      </Frame>
      <Frame label="Follow key states">
        <div className="flex flex-wrap gap-3">
          <FollowKey following={false} onToggle={noop} name="Mara" />
          <FollowKey following onToggle={noop} name="Mara" />
          <FollowKey following={false} busy onToggle={noop} name="Mara" />
        </div>
      </Frame>
      <div className="md:col-span-2 xl:col-span-3">
        <p className="mb-2 font-ft-body text-[13px] font-bold text-ft-text/70">Player profile page: not following yet / following, no shared game</p>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="-mt-2">
            <PlayerProfileView data={PROFILE} following={false} followers={PROFILE.counts.followers} busy={false} notice={null} onToggle={noop} />
          </div>
          <div className="-mt-2">
            <PlayerProfileView
              data={{ ...PROFILE, name: "Kit", avatar: "punk", followsMe: false, achievements: [], awards: [], vsYou: null, stats: { ...PROFILE.stats, games: 0, wins: 0, winRate: null, shitheads: 0 } }}
              following
              followers={PROFILE.counts.followers + 1}
              busy={false}
              notice="You can only follow players you have played with."
              onToggle={noop}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

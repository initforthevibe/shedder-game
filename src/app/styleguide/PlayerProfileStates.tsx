"use client";

import { PlayerProfileBody, type ProfileState } from "@/components/table/PlayerProfilePopup";
import type { PlayerCard } from "@/lib/achievements/playerCard";

/** The table's player profile popup (DEV-578), every state, on the sheet's panel. Sample data only. */

const CARD: PlayerCard = {
  name: "Mara",
  avatar: "frog",
  memberSince: "2026-03-14T09:30:00Z",
  gamesPlayed: 42,
  achievements: [
    { id: "dayStreak3", title: "Back again", earnedAt: "2026-11-09T19:00:00Z" },
    { id: "monthWin", title: "Winner of the month", earnedAt: "2026-11-01T00:00:00Z" },
    { id: "regular", title: "Regular", earnedAt: "2026-10-02T20:00:00Z" },
  ],
};

const STATES: { label: string; name: string; avatar: string; state: ProfileState; follow?: boolean }[] = [
  { label: "Loading", name: "Mara", avatar: "frog", state: { kind: "loading" } },
  { label: "Loaded", name: "Mara", avatar: "frog", state: { kind: "ok", card: CARD } },
  {
    label: "No achievements yet",
    name: "Kit",
    avatar: "punk",
    state: { kind: "ok", card: { ...CARD, name: "Kit", avatar: "punk", gamesPlayed: 1, achievements: [] } },
  },
  { label: "Another player, not followed (Follow key, View profile)", name: "Mara", avatar: "frog", state: { kind: "ok", card: { ...CARD, self: false, iFollow: false } }, follow: false },
  { label: "Another player, followed", name: "Mara", avatar: "frog", state: { kind: "ok", card: { ...CARD, self: false, iFollow: true } }, follow: true },
  { label: "Removed player", name: "Removed player", avatar: "♠", state: { kind: "gone" } },
  { label: "Could not load", name: "Jo", avatar: "granny", state: { kind: "error" } },
];

export function PlayerProfileStates() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {STATES.map((s) => (
        <figure key={s.label} className="m-0">
          <figcaption className="mb-2 font-ft-body text-[13px] font-bold text-ft-text/70">{s.label}</figcaption>
          <div className="mx-auto max-w-[375px] rounded-[28px] border-[3px] border-ft-ink bg-ft-panel pb-3 pt-4 shadow-[0_6px_0_#0d0624]">
            <PlayerProfileBody
              name={s.name}
              avatar={s.avatar}
              state={s.state}
              onRetry={() => {}}
              follow={s.follow === undefined ? undefined : { following: s.follow, busy: false, notice: null, onToggle: () => {} }}
              profileHref={s.follow === undefined ? undefined : "#"}
            />
          </div>
        </figure>
      ))}
    </div>
  );
}

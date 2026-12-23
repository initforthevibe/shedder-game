import { Avatar } from "@/components/play/Avatar";
import { ringClassForAvatar } from "@/lib/avatarRing";
import { BadgeImage } from "@/components/account/BadgeImage";
import { monthLabel, Stat } from "@/components/account/AchievementsSection";
import { BackLink } from "@/components/leagues/parts";
import { ProfileLeaguesView } from "@/components/leagues/ProfileLeaguesViews";
import { profileLeaguesOf, type ProfileLeague } from "@/lib/leagues/privacy";
import type { PlayerProfileData } from "@/lib/follows/types";
import { gamesTogetherLabel, headToHeadHeadline, joinedLabel, winRateLabel } from "@/lib/follows/labels";
import { memberSinceLabel } from "@/lib/game/playerCardClient";
import { FollowKey } from "./FollowKey";

function Versus({ label, you, them }: { label: string; you: number; them: number }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t-2 border-ft-ink/15 py-2 first:border-t-0">
      <span className={`text-right font-ft-display text-[24px] leading-none ${you > them ? "" : "text-ft-ink/55"}`}>{you}</span>
      <span className="font-ft-body text-[13px] font-bold text-ft-ink/70">{label}</span>
      <span className={`font-ft-display text-[24px] leading-none ${them > you ? "" : "text-ft-ink/55"}`}>{them}</span>
    </div>
  );
}

/**
 * A friend's profile (DEV-580), Duolingo style: header, counts, a Follow key, an overview grid, the
 * earned achievements and a "You vs them" card. Presentational: `ProfileFollowControl` owns the
 * follow request and passes `following`, `counts` and `onToggle`. The lists of who follows whom are
 * never shown here, only counts.
 */
export function PlayerProfileView({
  data,
  following,
  followers,
  busy,
  notice,
  onToggle,
  safety,
  leagues,
}: {
  data: PlayerProfileData;
  following: boolean;
  /** The follower count, already adjusted for a follow made on this page. */
  followers: number;
  busy: boolean;
  notice: string | null;
  onToggle: () => void;
  /** Report and Block (DEV-592). */
  safety?: React.ReactNode;
  /** The leagues this player shows (name and level only); read from `data.leagues` when not passed. */
  leagues?: ProfileLeague[];
}) {
  const shownLeagues = leagues ?? profileLeaguesOf(data);
  const { stats } = data;
  const earned = data.achievements;
  const awards = [...data.awards].sort((a, b) => b.month.localeCompare(a.month));
  return (
    <main className="mx-auto w-full max-w-[34rem] px-4 pb-16 pt-2">
      <BackLink href="/account/friends">Friends</BackLink>
      <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className={`grid size-[88px] flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-gold text-[40px] leading-none shadow-[3px_4px_0_#1a1340] ${ringClassForAvatar(data.avatar)}`}
          >
            <Avatar value={data.avatar} size={88} className="grid h-full! w-full! place-items-center" />
          </span>
          <div className="min-w-0">
            <h1 className="break-words font-ft-display text-[30px] font-normal leading-tight">{data.name}</h1>
            <p className="font-ft-body text-[15px] font-bold text-ft-ink/70">{joinedLabel(data.memberSince)}</p>
            {data.followsMe && (
              <span className="mt-1.5 inline-block rounded-full border-[2px] border-ft-ink bg-ft-teal px-2.5 py-0.5 font-ft-body text-[12px] font-bold">
                Follows you
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="Following" value={String(data.counts.following)} />
          <Stat label="Followers" value={String(followers)} />
          <Stat label="Games" value={String(stats.games)} />
        </div>

        <FollowKey following={following} busy={busy} onToggle={onToggle} name={data.name} className="mt-4 w-full" />
        {notice && (
          <p role="alert" className="mt-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-pink px-3 py-2 font-ft-body text-[15px] font-bold">
            {notice}
          </p>
        )}

        {safety && <div className="mt-4">{safety}</div>}

        <section aria-labelledby="overview-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
          <h2 id="overview-title" className="font-ft-display text-[24px] font-normal leading-none">
            Overview
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 min-[480px]:grid-cols-3">
            <Stat label="Level" value={String(stats.level.level)} hint={`${stats.level.xp} XP`} />
            <Stat label="Win rate" value={winRateLabel(stats.winRate)} hint={`${stats.wins} ${stats.wins === 1 ? "win" : "wins"}`} />
            <Stat label="Shithead finishes" value={String(stats.shitheads)} />
            <Stat label="Win streak" value={String(stats.winStreak.current)} hint={`best ${stats.winStreak.best}`} />
            <Stat label="Days in a row" value={String(stats.dayStreak.current)} hint={`best ${stats.dayStreak.best}`} />
            <Stat label="Member since" value={memberSinceLabel(data.memberSince) || "Unknown"} />
          </div>
        </section>

        <section aria-labelledby="vs-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
          <h2 id="vs-title" className="font-ft-display text-[24px] font-normal leading-none">
            You vs {data.name}
          </h2>
          {data.vsYou ? (
            <div className="mt-4 rounded-[14px] border-[3px] border-ft-ink bg-white/60 px-3 py-3">
              <p className="text-center font-ft-display text-[20px] leading-tight">{headToHeadHeadline(data.vsYou, data.name)}</p>
              <p className="mb-2 text-center font-ft-body text-[13px] font-bold text-ft-ink/65">{gamesTogetherLabel(data.vsYou.games)}</p>
              <div className="grid grid-cols-[1fr_auto_1fr] gap-2 font-ft-body text-[13px] font-bold text-ft-ink/65">
                <span className="text-right">You</span>
                <span aria-hidden />
                <span>{data.name}</span>
              </div>
              <Versus label="Wins" you={data.vsYou.yourWins} them={data.vsYou.theirWins} />
              <Versus label="Finished ahead" you={data.vsYou.aheadYou} them={data.vsYou.aheadThem} />
            </div>
          ) : (
            <p className="mt-3 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/70">
              You have not finished a game together yet. Once you do, the head to head shows up here.
            </p>
          )}
        </section>

        <ProfileLeaguesView leagues={shownLeagues} name={data.name} />

        <section aria-labelledby="ach-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
          <h2 id="ach-title" className="font-ft-display text-[24px] font-normal leading-none">
            Achievements
          </h2>
          {earned.length === 0 ? (
            <p className="mt-3 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/70">No achievements yet.</p>
          ) : (
            <ul className="m-0 mt-4 grid list-none grid-cols-1 gap-3 p-0 min-[480px]:grid-cols-2">
              {earned.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-3 py-2 shadow-[3px_3px_0_#1a1340]"
                >
                  <BadgeImage id={a.id} size={40} />
                  <span className="min-w-0 flex-1 font-ft-display text-[18px] leading-tight">
                    {a.name}
                    {a.count > 1 ? ` x${a.count}` : ""}
                  </span>
                  {a.earnedAt && (
                    <span className="flex-none font-ft-body text-[12px] font-bold text-ft-ink/70">{memberSinceLabel(a.earnedAt)}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {awards.length > 0 && (
            <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0">
              {awards.map((a) => (
                <li
                  key={`${a.month}-${a.kind}`}
                  className={`rounded-full border-[3px] border-ft-ink px-3 py-1 font-ft-body text-[14px] font-bold ${
                    a.kind === "monthWin" ? "bg-ft-gold" : "bg-ft-pink"
                  }`}
                >
                  {a.kind === "monthWin" ? "Winner of the month" : "Shithead of the month"}, {monthLabel(a.month)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

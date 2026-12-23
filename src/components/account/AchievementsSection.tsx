import type { Achievement, AchievementsData } from "@/lib/achievements/evaluate";
import type { MonthAward } from "@/lib/achievements/months";
import { BadgeImage } from "@/components/account/BadgeImage";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-10" as "October 2026". A malformed key is shown as it is. */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const name = MONTH_NAMES[m - 1];
  return name && y ? `${name} ${y}` : key;
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[14px] border-[3px] border-ft-ink bg-white/60 px-3 py-2">
      <p className="font-ft-display text-[26px] leading-none">{value}</p>
      <p className="mt-1 font-ft-body text-[13px] font-bold leading-tight text-ft-ink/70">{label}</p>
      {hint && <p className="font-ft-body text-[12px] font-medium leading-tight text-ft-ink/55">{hint}</p>}
    </div>
  );
}

function AchievementCard({ a }: { a: Achievement }) {
  const pct = a.progress ? Math.round((a.progress.current / a.progress.target) * 100) : 0;
  return (
    <li
      data-earned={a.earned}
      className={`flex items-start gap-3 rounded-[14px] border-[3px] border-ft-ink px-3 py-2.5 ${
        a.earned ? "bg-ft-gold shadow-[3px_3px_0_#1a1340]" : "bg-transparent text-ft-ink/60 [border-style:dashed]"
      }`}
    >
      <BadgeImage id={a.id} size={56} locked={!a.earned} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <p className="font-ft-display text-[19px] leading-tight">{a.name}</p>
          {a.earned && (
            <span className="flex-none rounded-md border-[2px] border-ft-ink bg-ft-teal px-1.5 py-0.5 font-ft-body text-[12px] font-bold leading-none text-ft-ink">
              {a.count > 1 ? `x${a.count}` : "Earned"}
            </span>
          )}
        </div>
        <p className="mt-1 font-ft-body text-[14px] font-medium leading-snug">{a.description}</p>
        {a.progress && !a.earned && (
          <div className="mt-2">
            <div
              role="progressbar"
              aria-label={`${a.name} progress`}
              aria-valuemin={0}
              aria-valuemax={a.progress.target}
              aria-valuenow={a.progress.current}
              className="h-2.5 overflow-hidden rounded-full border-2 border-ft-ink bg-white/60"
            >
              <div className="h-full bg-ft-blue" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 font-ft-body text-[12px] font-bold">
              {a.progress.current} of {a.progress.target}
            </p>
          </div>
        )}
      </div>
    </li>
  );
}

function AwardChip({ award }: { award: MonthAward }) {
  const win = award.kind === "monthWin";
  return (
    <li
      className={`rounded-full border-[3px] border-ft-ink px-3 py-1 font-ft-body text-[14px] font-bold text-ft-ink ${
        win ? "bg-ft-gold" : "bg-ft-pink"
      }`}
    >
      {win ? "Winner of the month" : "Shithead of the month"}, {monthLabel(award.month)}
    </li>
  );
}

/**
 * The achievements, level and streaks on the account page (DEV-537). Presentational: the page loads
 * the data (`loadAchievements`), derived from finished games, nothing stored. Phone first: one
 * column, two from 480px.
 */
export function AchievementsSection({ data }: { data: AchievementsData }) {
  const { level } = data;
  const earned = data.achievements.filter((a) => a.earned).length;
  const awards = [...data.awards].sort((a, b) => b.month.localeCompare(a.month));
  const pct = Math.round(level.fraction * 100);

  return (
    <section aria-labelledby="achievements-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="achievements-title" className="font-ft-display text-[26px] font-normal leading-none">
        Achievements
      </h2>

      <div className="mt-4 flex items-center gap-3">
        <span className="grid h-14 w-14 flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold font-ft-display text-[26px] leading-none shadow-[3px_3px_0_#1a1340]">
          {level.level}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-ft-display text-[20px] leading-none">Level {level.level}</p>
          <div
            role="progressbar"
            aria-label="XP to the next level"
            aria-valuemin={0}
            aria-valuemax={level.span}
            aria-valuenow={level.into}
            className="mt-2 h-3 overflow-hidden rounded-full border-[3px] border-ft-ink bg-white/60"
          >
            <div className="h-full bg-ft-teal" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 font-ft-body text-[13px] font-bold text-ft-ink/70">
            {level.xp} XP, {level.span - level.into} to level {level.level + 1}
          </p>
        </div>
      </div>
      <p className="mt-2 font-ft-body text-[13px] font-medium leading-snug text-ft-ink/60">
        Every finished game gives 10 XP plus 10 for each league point.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 min-[480px]:grid-cols-4">
        <Stat label="Games" value={String(data.games)} />
        <Stat label="Wins" value={String(data.wins)} />
        <Stat label="Win streak" value={String(data.winStreak.current)} hint={`best ${data.winStreak.best}`} />
        <Stat label="Days in a row" value={String(data.dayStreak.current)} hint={`best ${data.dayStreak.best}`} />
      </div>

      <h3 className="mb-3 mt-6 font-ft-body text-[16px] font-bold">
        Badges <span className="font-medium text-ft-ink/60">({earned} of {data.achievements.length})</span>
      </h3>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[480px]:grid-cols-2">
        {data.achievements.map((a) => (
          <AchievementCard key={a.id} a={a} />
        ))}
      </ul>

      <h3 className="mb-3 mt-6 font-ft-body text-[16px] font-bold">Monthly titles</h3>
      {awards.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {awards.map((a) => (
            <AwardChip key={`${a.month}-${a.kind}`} award={a} />
          ))}
        </ul>
      ) : (
        <p className="font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">
          Play 5 games in a month against the same crowd and finish on top (or eat the most shit) to hold a title
          when the month closes.
        </p>
      )}
    </section>
  );
}

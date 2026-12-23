import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import {
  PERIODS,
  TIE_BREAK_LINE,
  buildLeaderboardRows,
  periodCountsLine,
  periodLabel,
  periodTabLabel,
  type LeaderboardRow,
  type LeaderboardRowView,
  type Period,
} from "@/lib/leagues/view";
import { EmptyCard, ErrorBox, PlayerAvatar, SectionHeading, SkeletonBlocks } from "./parts";

export interface LeaderboardData {
  period: Period;
  since: string;
  rows: LeaderboardRow[];
}

export type LeaderboardState =
  | { status: "loading" }
  | { status: "ok"; data: LeaderboardData }
  | { status: "error"; message: string };

/** Rank bubble, player, points, then games / wins / shithead (a header row from sm up). */
const ROW_GRID =
  "grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:grid-cols-[48px_minmax(0,1fr)_72px_72px_72px_88px] sm:gap-x-4";

function PeriodSwitch({
  period,
  onPeriod,
}: {
  period: Period;
  onPeriod: (p: Period) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Leaderboard period"
      className="ft-slab ft-press-md mb-[5px] inline-flex rounded-full border-[3px] border-ft-ink bg-ft-cream"
    >
      {PERIODS.map((p, i) => {
        const on = period === p;
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            onClick={() => onPeriod(p)}
            className={`ft-press-seg relative min-h-[44px] cursor-pointer px-5 font-ft-display text-[16px] tracking-[0.02em] text-ft-ink outline-none focus-visible:z-[1] focus-visible:shadow-[inset_0_0_0_3px_#1a1340]! ${
              i > 0 ? "rounded-r-full border-l-2 border-ft-ink" : "rounded-l-full"
            } ${on ? "bg-ft-gold" : "bg-ft-cream"}`}
          >
            {periodTabLabel(p)}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ label, value, dim }: { label: string; value: React.ReactNode; dim?: boolean }) {
  return (
    <span className={`block sm:text-center ${dim ? "opacity-60" : ""}`}>
      <span className="block text-[12px] font-bold uppercase tracking-[0.06em] opacity-70 sm:sr-only">
        {label}
      </span>
      <span className="font-ft-display text-[20px] leading-none sm:text-[22px]">{value}</span>
    </span>
  );
}

function Row({ row }: { row: LeaderboardRowView }) {
  const tone = row.isFirst
    ? "bg-ft-gold text-ft-ink"
    : row.isMe
      ? "bg-ft-teal text-ft-ink"
      : "bg-ft-cream text-ft-ink";
  const ring = row.isMe ? "ring-[4px] ring-ft-blue ring-offset-2 ring-offset-ft-felt" : "";
  return (
    <li
      aria-current={row.isMe ? "true" : undefined}
      className={`${ROW_GRID} rounded-[18px] border-[3px] border-ft-ink px-2.5 py-3 shadow-[3px_4px_0_#0d0624] sm:px-4 ${tone} ${ring}`}
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-full border-[3px] border-ft-ink font-ft-display text-[18px] leading-none ${
          row.isFirst ? "bg-white" : "bg-ft-face"
        }`}
      >
        <span className="sr-only">{row.rankSpoken}: </span>
        <span aria-hidden="true">
          {row.rank}
          {row.tied && <span className="text-[13px]">=</span>}
        </span>
      </span>

      <span className="flex min-w-0 items-center gap-2 sm:gap-3">
        <PlayerAvatar value={row.avatar} size={36} />
        <span className="min-w-0">
          <span className="block break-words font-ft-body text-[18px] font-bold leading-tight sm:truncate">
            {row.name}
          </span>
          {row.isMe && (
            <span className="mt-0.5 inline-block rounded-full border-2 border-ft-ink bg-ft-face px-2 text-[12px] font-bold leading-[18px]">
              You
            </span>
          )}
        </span>
      </span>

      <span className="text-right sm:text-center">
        <span className="sr-only">Points </span>
        <span className="font-ft-display text-[24px] leading-none sm:text-[28px]">{row.points}</span>
        <span aria-hidden="true" className="ml-1 text-[13px] font-bold opacity-70 sm:hidden">
          pts
        </span>
      </span>

      <span className="col-span-3 grid grid-cols-3 gap-2 border-t-2 border-ft-ink/20 pt-2 sm:contents sm:border-0 sm:pt-0">
        <Stat label="Games" value={row.games} />
        <Stat label="Wins" value={row.wins} />
        <Stat label="Shithead" value={row.shitheadCount} dim={row.shitheadCount === 0} />
      </span>
    </li>
  );
}

function Table({ rows, currentUserId }: { rows: LeaderboardRow[]; currentUserId: string }) {
  const views = buildLeaderboardRows(rows, currentUserId);
  return (
    <div>
      <div
        aria-hidden="true"
        className={`${ROW_GRID} mb-2 px-4 font-ft-body text-[13px] font-bold uppercase tracking-[0.08em] text-ft-text/70 max-sm:hidden`}
      >
        <span>Rank</span>
        <span>Player</span>
        <span className="text-center">Points</span>
        <span className="text-center">Games</span>
        <span className="text-center">Wins</span>
        <span className="text-center">Shithead</span>
      </div>
      <ol className="m-0 grid list-none gap-3 p-0">
        {views.map((row) => (
          <Row key={row.profileId} row={row} />
        ))}
      </ol>
    </div>
  );
}

/** Presentational leaderboard: header with the period switch, then loading, error, empty or the table. */
export function LeaderboardView({
  state,
  period,
  onPeriod,
  onRetry,
  currentUserId,
}: {
  state: LeaderboardState;
  period: Period;
  onPeriod: (p: Period) => void;
  onRetry: () => void;
  currentUserId: string;
}) {
  const uid = useId();
  const label = state.status === "ok" ? periodLabel(state.data.period, state.data.since) : "";
  return (
    <section aria-labelledby={`${uid}-leaderboard-heading`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <SectionHeading id={`${uid}-leaderboard-heading`} focusable>Leaderboard</SectionHeading>
        <PeriodSwitch period={period} onPeriod={onPeriod} />
      </div>

      {label && (
        <p className="mb-4 font-ft-body text-[16px] font-bold text-ft-text/80">{label}</p>
      )}

      {state.status === "loading" && (
        <SkeletonBlocks count={4} className="h-[76px] rounded-[18px]!" wrapperClassName="grid gap-3" />
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <ErrorBox>{state.message}</ErrorBox>
          <PillButton
            variant="secondary"
            onClick={() => {
              // the button unmounts while retrying: keep focus on the section
              document.getElementById("leaderboard-heading")?.focus();
              onRetry();
            }}
          >
            Try again
          </PillButton>
        </div>
      )}

      {state.status === "ok" && state.data.rows.length === 0 && (
        <EmptyCard title="No games yet">
          Start a league game and the first results land here.
        </EmptyCard>
      )}

      {state.status === "ok" && state.data.rows.length > 0 && (
        <Table rows={state.data.rows} currentUserId={currentUserId} />
      )}

      <p className="mt-4 max-w-[60ch] font-ft-body text-[15px] font-medium leading-snug text-ft-text/75">
        Points per game: 4 for the win, 2 for second, 1 for third, 0 for the shithead.
      </p>
      <p className="mt-2 max-w-[60ch] font-ft-body text-[15px] font-medium leading-snug text-ft-text/75">
        {TIE_BREAK_LINE} {periodCountsLine(state.status === "ok" ? state.data.period : period)}
      </p>
    </section>
  );
}

import { PillButton } from "@/components/ui/PillButton";
import type { RulesetSummary } from "@/lib/leagues/view";
import { Chip, EmptyCard, ErrorBox, PageHeading, RulesetChips, SkeletonBlocks } from "./parts";

export interface PublicLeague {
  id: string;
  name: string;
  ruleset: RulesetSummary;
  memberCount: number;
}

export interface PublicDirectoryViewProps {
  /** null while loading */
  leagues: PublicLeague[] | null;
  loadError: string | null;
  /** id of the league being joined, if any */
  joining: string | null;
  joinErrors: Record<string, string>;
  onJoin: (leagueId: string) => void;
}

/** Presentational body of /leagues/browse. */
export function PublicDirectoryView({
  leagues,
  loadError,
  joining,
  joinErrors,
  onJoin,
}: PublicDirectoryViewProps) {
  return (
    <>
      <PageHeading
        title="Public leagues"
        lede="Open leagues. Jump in and start competing. Only Public leagues are listed here; Invite only and By request leagues are found through a link or an invitation."
      />

      {loadError && (
        <div className="mb-6">
          <ErrorBox>{loadError}</ErrorBox>
        </div>
      )}

      {leagues === null && !loadError && (
        <SkeletonBlocks
          count={3}
          className="h-[190px]"
          wrapperClassName="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        />
      )}

      {leagues !== null && leagues.length === 0 && (
        <EmptyCard title="No public leagues yet">
          Be the first: create a league and make it public.
        </EmptyCard>
      )}

      {leagues !== null && leagues.length > 0 && (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {leagues.map((league) => (
            <li
              key={league.id}
              className="flex flex-col gap-3 rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-5 text-ft-ink shadow-[5px_6px_0_#0d0624]"
            >
              <h2 className="break-words font-ft-display text-[26px] font-normal leading-tight">
                {league.name}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="teal">
                  {league.memberCount} {league.memberCount === 1 ? "member" : "members"}
                </Chip>
                <RulesetChips ruleset={league.ruleset} />
              </div>
              {joinErrors[league.id] && <ErrorBox>{joinErrors[league.id]}</ErrorBox>}
              <PillButton
                disabled={joining === league.id}
                aria-busy={joining === league.id}
                aria-label={`Join league ${league.name}`}
                onClick={() => onJoin(league.id)}
                className="mt-auto w-full"
              >
                {joining === league.id ? "Joining..." : "Join league"}
              </PillButton>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

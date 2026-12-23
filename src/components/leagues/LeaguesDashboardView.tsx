import { useId } from "react";
import Link from "next/link";
import { PillButton } from "@/components/ui/PillButton";
import { INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";
import type { LeagueVisibility } from "@/lib/leagues/privacy";
import { requestsChipLabel } from "@/lib/leagues/requests";
import { INVITE_CODE_LENGTH, type RulesetSummary } from "@/lib/leagues/view";
import {
  CARD_CLASS,
  Chip,
  EmptyCard,
  ErrorBox,
  FELT_FOCUS,
  PageHeading,
  RulesetChips,
  SectionHeading,
  SkeletonBlocks,
  VisibilityChip,
} from "./parts";

export interface MyLeague {
  id: string;
  name: string;
  visibility: LeagueVisibility;
  role: "admin" | "member";
  ruleset: RulesetSummary;
  /** Join requests waiting for the admin (By request leagues); absent or 0 shows nothing. */
  pendingRequests?: number;
}

export interface LeaguesDashboardViewProps {
  /** null while loading */
  leagues: MyLeague[] | null;
  loadError: string | null;
  code: string;
  onCodeChange: (value: string) => void;
  joining: boolean;
  joinError: string | null;
  onJoin: (e: React.FormEvent) => void;
  /** The Invitations section (live data or a styleguide sample); it renders nothing when empty. */
  invitations?: React.ReactNode;
  /** The "Your requests" section under Invitations (join requests I sent); renders nothing when empty. */
  yourRequests?: React.ReactNode;
}

const CARD_LINK =
  "group flex flex-col gap-3 rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-5 text-ft-ink no-underline shadow-[5px_6px_0_#0d0624] transition-[transform,box-shadow] duration-200 ease-out motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-[8px_11px_0_#0d0624]";

/** Presentational body of /leagues for a signed-in player. */
export function LeaguesDashboardView({
  leagues,
  loadError,
  code,
  onCodeChange,
  joining,
  joinError,
  onJoin,
  invitations,
  yourRequests,
}: LeaguesDashboardViewProps) {
  const uid = useId();
  return (
    <>
      <PageHeading
        title="Leagues"
        lede="Your competitions. Create one, join one, or browse what is out there."
      />

      {invitations}

      {yourRequests}

      <div className="mb-10 flex flex-col gap-3 sm:flex-row">
        <PillButton href="/leagues/new" className="w-full sm:w-auto">
          Create a league
        </PillButton>
        <PillButton href="/leagues/browse" variant="secondary" className="w-full sm:w-auto">
          Browse public leagues
        </PillButton>
      </div>

      <section aria-labelledby={`${uid}-join-code-heading`} className={`${CARD_CLASS} mb-12 max-w-[44rem]`}>
        <h2 id={`${uid}-join-code-heading`} className="font-ft-display text-[26px] font-normal leading-none">
          Join with an invite code
        </h2>
        <form onSubmit={onJoin} className="mt-4">
          <label htmlFor={`${uid}-league-invite-code`} className={LABEL_CLASS}>
            Invite code
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id={`${uid}-league-invite-code`}
              type="text"
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
              // roomy on purpose: a pasted "a1b2-c3d4 e5f6" is cut to 12 characters by the helper, not by the browser
              maxLength={32}
              placeholder="a1b2c3d4e5f6"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              aria-describedby={`${uid}-league-invite-code-hint`}
              className={`${INPUT_CLASS} min-w-0 flex-1 text-center font-ft-display tracking-[0.12em]`}
            />
            <PillButton
              type="submit"
              disabled={joining || code.length !== INVITE_CODE_LENGTH}
              aria-busy={joining}
              className="w-full sm:w-auto"
            >
              {joining ? "Joining..." : "Join league"}
            </PillButton>
          </div>
          <p
            id={`${uid}-league-invite-code-hint`}
            className="mt-2 font-ft-body text-[14px] font-medium text-ft-ink/60"
          >
            {INVITE_CODE_LENGTH} characters
          </p>
          {joinError && (
            <div className="mt-3">
              <ErrorBox>{joinError}</ErrorBox>
            </div>
          )}
        </form>
      </section>

      <section aria-labelledby={`${uid}-my-leagues-heading`}>
        <div className="mb-5">
          <SectionHeading id={`${uid}-my-leagues-heading`}>My leagues</SectionHeading>
        </div>

        {loadError && <ErrorBox>{loadError}</ErrorBox>}

        {leagues === null && !loadError && (
          <SkeletonBlocks
            count={3}
            className="h-[132px]"
            wrapperClassName="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          />
        )}

        {leagues !== null && leagues.length === 0 && (
          <EmptyCard title="No leagues yet">
            Create one, or join with an invite code from a friend.
          </EmptyCard>
        )}

        {leagues !== null && leagues.length > 0 && (
          <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {leagues.map((league) => (
              <li key={league.id} className="flex">
                <Link
                  href={`/leagues/${league.id}`}
                  className={`${CARD_LINK} w-full ${FELT_FOCUS}`}
                >
                  <span className="break-words font-ft-display text-[26px] leading-tight">
                    {league.name}
                  </span>
                  <span className="mt-auto flex flex-wrap gap-1.5">
                    {league.role === "admin" && <Chip tone="teal">Admin</Chip>}
                    {league.role === "admin" && requestsChipLabel(league.pendingRequests) && (
                      <Chip tone="gold">{requestsChipLabel(league.pendingRequests)}</Chip>
                    )}
                    <VisibilityChip visibility={league.visibility} />
                    <RulesetChips ruleset={league.ruleset} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

import { useId } from "react";
import Link from "next/link";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { PillButton } from "@/components/ui/PillButton";
import {
  memberCountLabel,
  rosterNote,
  type LeagueAccessView,
  type LeagueViewer,
  type LeagueVisibility,
} from "@/lib/leagues/privacy";
import type { RulesetSummary } from "@/lib/leagues/view";
import {
  CARD_CLASS,
  Chip,
  ErrorBox,
  PlayerAvatar,
  RulesetChips,
  SectionHeading,
  VisibilityChip,
} from "./parts";

export interface LeagueInfo {
  id: string;
  name: string;
  visibility: LeagueVisibility;
  /** Null when the viewer may not see the ruleset (an outsider of a private league). */
  rulesetSummary: RulesetSummary | null;
  inviteCode: string | null;
}

export interface LeagueMember {
  profileId: string | null;
  displayName: string | null;
  avatar: string | null;
  role: string;
}

export interface LeagueDetailViewProps {
  league: LeagueInfo;
  members: LeagueMember[];
  isMember: boolean;
  isAdmin: boolean;
  currentUserId: string;
  /** Member, admin or outsider; the server decides (spec section 3). */
  viewer?: LeagueViewer;
  /** What this viewer may see; absent means the page is as for a member (the older shape). */
  access?: LeagueAccessView;
  /** Total members, including those who keep the league off their profile; null when not known. */
  memberCount?: number | null;
  /** The leaderboard section, rendered by the caller (live data or a styleguide sample). */
  leaderboard: React.ReactNode;
  codeCopied: boolean;
  canShare: boolean;
  onShareCode: () => void;
  starting: boolean;
  startError: string | null;
  onStart: () => void;
  /** The key for a non-member (OutsiderAction live, OutsiderActionView in the styleguide). */
  outsiderAction?: React.ReactNode;
  /** The admin's "Who can join" card (settings, confirmation sheets). */
  settings?: React.ReactNode;
  /** The admin's join request queue (By request level). */
  requests?: React.ReactNode;
  /** A member's "show on my profile" switch. */
  profileSwitch?: React.ReactNode;
  /** The "Invite friends" panel for members (live or a styleguide sample). */
  invitePanel?: React.ReactNode;
  /** The "Live now" strip for members (live, or a styleguide sample); renders nothing when empty. */
  liveNow?: React.ReactNode;
}

/** Presentational body of /leagues/[id]. State and the three actions live in LeagueDetail. */
export function LeagueDetailView({
  league,
  members,
  isMember,
  isAdmin,
  currentUserId,
  leaderboard,
  codeCopied,
  canShare,
  onShareCode,
  starting,
  startError,
  onStart,
  outsiderAction,
  settings,
  requests,
  profileSwitch,
  invitePanel,
  liveNow,
  viewer,
  access,
  memberCount = null,
}: LeagueDetailViewProps) {
  const uid = useId();
  const outsider = viewer ? viewer === "outsider" : !isMember;
  // Without an access block the page is the member page, as before; an outsider's default is closed.
  const may: LeagueAccessView =
    access ??
    (outsider
      ? { roster: "shown", standings: false, rulesetVisible: false, live: false, rail: false, chatSend: false, joinKey: "none" }
      : { roster: "all", standings: true, rulesetVisible: true, live: true, rail: true, chatSend: true, joinKey: "leave" });
  const total = memberCount ?? (outsider ? null : members.length);
  return (
    <div className="space-y-12">
      <section aria-labelledby={`${uid}-league-title`} className={`${CARD_CLASS} sm:p-8`}>
        <h1
          id={`${uid}-league-title`}
          className="break-words font-ft-display text-[36px] font-normal leading-none sm:text-[48px]"
        >
          {league.name}
        </h1>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {isAdmin && <Chip tone="teal">Admin</Chip>}
          <VisibilityChip visibility={league.visibility} />
          {total !== null && <Chip tone="teal">{memberCountLabel(total)}</Chip>}
          {may.rulesetVisible && league.rulesetSummary && <RulesetChips ruleset={league.rulesetSummary} />}
        </div>

        {isAdmin && league.inviteCode && (
          <div className="mt-6 rounded-[18px] border-[3px] border-ft-ink bg-ft-face p-4">
            <p className="font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
              Invite code
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
              <p className="min-w-0 flex-1 break-all font-ft-display text-[30px] leading-none tracking-[0.16em] sm:text-[36px]">
                {league.inviteCode}
              </p>
              <PillButton variant="secondary" onClick={onShareCode} className="w-full sm:w-auto">
                {canShare ? "Share code" : codeCopied ? "Copied" : "Copy code"}
              </PillButton>
              <span role="status" className="sr-only">
                {codeCopied ? "Invite code copied" : ""}
              </span>
            </div>
          </div>
        )}

        <div className="mt-6">
          {isMember ? (
            <div>
              {startError && (
                <div className="mb-3">
                  <ErrorBox>{startError}</ErrorBox>
                </div>
              )}
              <PillButton
                size="lg"
                onClick={onStart}
                disabled={starting}
                aria-busy={starting}
                className="w-full"
              >
                {starting ? "Creating room..." : "Start a league game"}
              </PillButton>
              <p className="mt-3 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/70">
                Opens a room for 2–4 players with this league&apos;s rules.
              </p>
            </div>
          ) : (
            outsiderAction
          )}
        </div>
      </section>

      {isMember && invitePanel}

      {isAdmin && settings}

      {isAdmin && requests}

      {may.live && liveNow}

      {may.standings && leaderboard}

      {isMember && profileSwitch && (
        <section aria-labelledby={`${uid}-profile-heading`} className={`${CARD_CLASS} sm:p-8`}>
          <h2 id={`${uid}-profile-heading`} className="font-ft-display text-[28px] font-normal leading-none">
            On your profile
          </h2>
          <p className="mb-4 mt-2 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/80">
            People who can open your profile see this league by name and level. Hiding it also leaves you out of the member
            list that outsiders see.
          </p>
          {profileSwitch}
        </section>
      )}

      <section aria-labelledby={`${uid}-members-heading`}>
        <div className="mb-5">
          <SectionHeading id={`${uid}-members-heading`}>Members</SectionHeading>
        </div>

        {members.length === 0 ? (
          outsider && total ? null : (
            <p className={`${CARD_CLASS} text-center font-ft-body text-[17px] font-bold`}>
              No members yet.
            </p>
          )
        ) : (
          <ul className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((member) => {
              const isMe = member.profileId === currentUserId;
              return (
                <li
                  key={member.profileId ?? member.displayName}
                  className={`flex min-h-[64px] items-center gap-3 rounded-[18px] border-[3px] border-ft-ink px-4 py-3 text-ft-ink shadow-[3px_4px_0_#0d0624] ${
                    isMe ? "bg-ft-teal" : "bg-ft-cream"
                  }`}
                >
                  <PlayerAvatar value={member.avatar} size={40} />
                  <span className="min-w-0 flex-1 truncate font-ft-body text-[18px] font-bold">
                    {playerNameOrRemoved(member.displayName)}
                    {isMe && <span className="ml-1.5 font-medium text-ft-ink/70">(you)</span>}
                  </span>
                  {member.role === "admin" && <Chip tone="gold">Admin</Chip>}
                </li>
              );
            })}
          </ul>
        )}
        {(outsider || may.roster === "shown") && (
          <p className="mt-4 font-ft-body text-[15px] font-medium leading-snug text-ft-text/80">{rosterNote(total, members.length)}</p>
        )}
      </section>
    </div>
  );
}

/** League missing (an unknown or malformed id is a 404 for everyone). `forbidden` is the older invite-only answer. */
export function LeagueNotFoundView({ forbidden }: { forbidden: boolean }) {
  return (
    <div className="mx-auto max-w-[34rem] pt-6">
      <div className={`${CARD_CLASS} text-center sm:p-10`}>
        <h1 className="font-ft-display text-[34px] font-normal leading-none">League not found</h1>
        <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">
          {forbidden
            ? "This league is invite-only. You need a code to get in."
            : "This league does not exist or has been removed."}
        </p>
        <div className="mt-6 flex justify-center">
          <PillButton href="/leagues" variant="secondary">
            Back to leagues
          </PillButton>
        </div>
      </div>
    </div>
  );
}

/** Signed-out pitch for /leagues. */
export function LeaguesPitchView() {
  return (
    <div className="mx-auto max-w-[34rem] pt-4">
      <div className={`${CARD_CLASS} sm:p-8`}>
        <h1 className="font-ft-display text-[40px] font-normal leading-none sm:text-[46px]">
          Leagues
        </h1>
        <p className="mt-3 font-ft-body text-[18px] font-medium leading-snug">
          Run a proper season with your crew. Track wins, crown the shithead champion, settle the
          score.
        </p>
        <ul className="mt-5 list-none space-y-2 p-0 font-ft-body text-[17px] font-bold">
          {[
            "Create a private or public league",
            "Invite your crew with a code",
            "Play games and rack up points",
            "The leaderboard never lies",
          ].map((line) => (
            <li key={line} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-[7px] h-3 w-3 flex-none rounded-full border-2 border-ft-ink bg-ft-gold"
              />
              {line}
            </li>
          ))}
        </ul>
        <div className="mt-7">
          <PillButton href="/login" className="w-full">
            Sign in to play leagues
          </PillButton>
          <p className="mt-3 text-center font-ft-body text-[15px] font-medium text-ft-ink/70">
            Magic link sign-in, no password required.
          </p>
        </div>
      </div>
      <p className="mt-4 text-center">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center font-ft-body text-[16px] font-bold text-ft-text underline underline-offset-4 hover:text-ft-gold"
        >
          Back to the home page
        </Link>
      </p>
    </div>
  );
}

"use client";

import { useState } from "react";
import { PRISON_RULES } from "@/../content/rules";
import { PRISON_RULE_KEY } from "@/lib/game/config";
import { rankLeaderboard } from "@/lib/leagues/ranking";
import { normaliseInviteCode, type Period } from "@/lib/leagues/view";
import { HOUSE_RULE_KEYS_HIDDEN, withTableLevel } from "@/lib/game/tableLevel";
import { LiveNowView } from "@/components/leagues/LiveNowView";
import { OutsiderActionView } from "@/components/leagues/OutsiderActionView";
import { LeaguePrivacyStates } from "./LeaguePrivacyStates";
import { InvitationsView } from "@/components/leagues/InvitationsView";
import {
  InviteFriendsPanelView,
  type InvitePanelState,
} from "@/components/leagues/InviteFriendsPanelView";
import {
  FindPlayerPanelView,
  type EmailState,
  type FindTab,
  type NameSearchState,
  type ShareInfo,
} from "@/components/leagues/FindPlayerPanelView";
import type { FoundPlayer } from "@/lib/leagues/findPlayer";
import type { InvitableRow, InvitationRow } from "@/lib/leagues/invites";
import { LeaguesDashboardView, type MyLeague } from "@/components/leagues/LeaguesDashboardView";
import { PublicDirectoryView, type PublicLeague } from "@/components/leagues/PublicDirectoryView";
import {
  CreateLeagueFormView,
  type CreateLeagueValues,
  type PrisonRuleOption,
} from "@/components/leagues/CreateLeagueFormView";
import {
  LeagueDetailView,
  LeagueNotFoundView,
  LeaguesPitchView,
  type LeagueInfo,
  type LeagueMember,
} from "@/components/leagues/LeagueDetailView";
import {
  LeaderboardView,
  type LeaderboardData,
  type LeaderboardState,
} from "@/components/leagues/LeaderboardView";

/**
 * League screens with sample props, so they render without Supabase. Frames take the width of
 * the page: narrow the window to 320 or 375 for the phone layout, use a wide one for desktop.
 */

const noop = () => {};
const ME = "p-me";

const LIVE_NOW = [
  {
    gameId: "g1",
    startedAt: "2026-11-20T20:00:00Z",
    players: [
      { profileId: "p-a", name: "Mara", avatar: "frog" },
      { profileId: "p-b", name: "Kit", avatar: "punk" },
    ],
    ruleset: { label: "Advanced rules", level: "expert" as const },
    watchers: 2,
  },
];

const MY_LEAGUES: MyLeague[] = [
  {
    id: "l1",
    name: "Friday Night Carnage",
    visibility: "invite_only",
    role: "admin",
    ruleset: { preset: "sa", deckCount: 1, turnSeconds: 60, level: "beginner" },
  },
  {
    id: "l2",
    name: "Office Shitheads",
    visibility: "public",
    role: "member",
    ruleset: { preset: "basic", deckCount: 1, turnSeconds: 0, level: "expert" },
  },
  {
    id: "l4",
    name: "Tuesday Regulars",
    visibility: "request",
    role: "admin",
    pendingRequests: 3,
    ruleset: { preset: "basic", deckCount: 1, turnSeconds: 30, level: "beginner" },
  },
  {
    id: "l3",
    name: "A league with a very long name that keeps going and going",
    visibility: "invite_only",
    role: "member",
    ruleset: { preset: "basic", deckCount: 1, turnSeconds: 30, level: "beginner" },
  },
];

const SAMPLE_NOW = new Date("2026-11-19T12:00:00Z");

const INVITATIONS: InvitationRow[] = [
  { id: "i1", leagueName: "Friday Night Carnage", visibility: "invite_only", inviterName: "Harry", createdAt: "2026-11-19T08:00:00Z" },
  { id: "i2", leagueName: "Office Shitheads", visibility: "public", inviterName: "A player with a rather long display name", createdAt: "2026-11-15T08:00:00Z" },
];

const FRIENDS: InvitableRow[] = [
  { id: "f1", name: "Sam", avatar: "sailor", inviteId: null },
  { id: "f2", name: "Marnie", avatar: "marnie", inviteId: "inv-2" },
  { id: "f3", name: "A friend with a very long display name indeed", avatar: "chicken", inviteId: null },
];

const PUBLIC_LEAGUES: PublicLeague[] = [
  { id: "p1", name: "Open Table", memberCount: 14, ruleset: { preset: "basic", deckCount: 1, turnSeconds: 60, level: "beginner" } },
  { id: "p2", name: "Expansion Rats", memberCount: 1, ruleset: { preset: "sa", deckCount: 1, turnSeconds: 30, level: "expert" } },
  { id: "p3", name: "Slow Burners", memberCount: 6, ruleset: { preset: "basic", deckCount: 1, turnSeconds: 0, level: "beginner" } },
];

const PRISON_OPTIONS: PrisonRuleOption[] = PRISON_RULES.filter(
  (r) => r.digital && !HOUSE_RULE_KEYS_HIDDEN.includes(PRISON_RULE_KEY[r.title] ?? r.title),
).map((r) => ({
  key: PRISON_RULE_KEY[r.title] ?? r.title,
  title: r.title,
  body: r.body,
}));

const LEAGUE: LeagueInfo = {
  id: "l1",
  name: "Friday Night Carnage",
  visibility: "invite_only",
  rulesetSummary: { preset: "sa", deckCount: 1, turnSeconds: 60, level: "expert" },
  inviteCode: "a1b2c3d4e5f6",
};

const KEYS = ["gorilla", "sailor", "oldman", "marnie", "chicken", "dove", "neckbeard", "granny"];
const NAMES = ["Harry", "Sam", "You", "Marnie", "Chick", "Dove", "Neil", "Gran"];

const MEMBERS: LeagueMember[] = KEYS.map((k, i) => ({
  profileId: NAMES[i] === "You" ? ME : `p-${k}`,
  displayName: NAMES[i] === "You" ? "Pascal" : NAMES[i],
  avatar: k,
  role: i === 2 ? "admin" : "member",
}));

/** Sample standings; the fourth and fifth players are level on every rung, so they share a rank. */
const BOARD: LeaderboardData = {
  period: "month",
  since: "2026-11-01T00:00:00.000Z",
  rows: rankLeaderboard(
    KEYS.map((k, i) => {
      const j = i === 4 ? 3 : i;
      return {
        profileId: NAMES[i] === "You" ? ME : `p-${k}`,
        displayName: NAMES[i] === "You" ? "Pascal" : NAMES[i],
        avatar: k,
        points: 42 - j * 5,
        games: 18 - j,
        wins: Math.max(0, 9 - j * 2),
        shitheadCount: j === 0 ? 0 : j,
      };
    }),
  ),
};

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-10">
      <h3 className="mb-3 font-ft-body text-[15px] font-bold uppercase tracking-[0.08em] text-ft-text/70">
        {title}
      </h3>
      <div className="rounded-[24px] border-[3px] border-dashed border-ft-text/30 p-4 min-[900px]:p-6">
        {children}
      </div>
    </div>
  );
}

function Invitations({
  invitations,
  loadError = null,
  busyId = null,
  errors = {},
}: {
  invitations: InvitationRow[];
  loadError?: string | null;
  busyId?: string | null;
  errors?: Record<string, string>;
}) {
  return (
    <InvitationsView
      invitations={invitations}
      loadError={loadError}
      busyId={busyId}
      errors={errors}
      now={SAMPLE_NOW}
      onAccept={noop}
      onDecline={noop}
      onDeclineAll={noop}
    />
  );
}

function InvitePanel({ state, error = null, busyId = null }: { state: InvitePanelState; error?: string | null; busyId?: string | null }) {
  return (
    <InviteFriendsPanelView
      state={state}
      busyId={busyId}
      error={error}
      onInvite={noop}
      onWithdraw={noop}
      onRetry={noop}
    />
  );
}

const FOUND: FoundPlayer[] = [
  { id: "f1", name: "Marnie", avatar: "marnie", memberSince: "March 2026" },
  { id: "f2", name: "Marnie", avatar: "gorilla", memberSince: "November 2026" },
];

function FindPanel({
  tab = "name",
  name = "Marnie",
  search = { status: "idle" },
  invitedIds = [],
  inviteError = null,
  email = "",
  emailState = { status: "idle" },
  share = { kind: "link" },
  copied = false,
}: {
  tab?: FindTab;
  name?: string;
  search?: NameSearchState;
  invitedIds?: string[];
  inviteError?: string | null;
  email?: string;
  emailState?: EmailState;
  share?: ShareInfo;
  copied?: boolean;
}) {
  return (
    <FindPlayerPanelView
      tab={tab}
      onTab={noop}
      name={name}
      onNameChange={noop}
      onSearch={noop}
      search={search}
      invitedIds={new Set(invitedIds)}
      busyId={null}
      inviteError={inviteError}
      email={email}
      onEmailChange={noop}
      onSendEmail={noop}
      emailState={emailState}
      share={share}
      copied={copied}
      onCopy={noop}
      onInvite={noop}
    />
  );
}

function Dashboard({ leagues, loadError }: { leagues: MyLeague[] | null; loadError?: string }) {
  const [code, setCode] = useState("");
  return (
    <LeaguesDashboardView
      leagues={leagues}
      loadError={loadError ?? null}
      code={code}
      onCodeChange={(v) => setCode(normaliseInviteCode(v))}
      joining={false}
      joinError={null}
      onJoin={(e) => e.preventDefault()}
    />
  );
}

function CreateForm({ error }: { error: string | null }) {
  const [values, setValues] = useState<CreateLeagueValues>({
    name: error ? "" : "Friday night carnage",
    visibility: "invite_only",
    ruleset: "standard",
    custom: null,
    stealing: false,
    saved: null,
    turnSeconds: 60,
    prison: { slap: true },
  });
  return (
    <CreateLeagueFormView
      values={values}
      prisonRules={PRISON_OPTIONS}
      onChange={(patch) => setValues((p) => ({ ...p, ...patch }))}
      onTogglePrison={(key) =>
        setValues((p) => ({ ...p, prison: { ...p.prison, [key]: !p.prison[key] } }))
      }
      onLevelChange={(level) => setValues((p) => ({ ...p, prison: withTableLevel(p.prison, level) }))}
      submitting={false}
      error={error}
      onSubmit={(e) => e.preventDefault()}
    />
  );
}

/** The leaderboard with its own period switch, so the segmented control can be tried. */
function Board({ state, startPeriod = "month" }: { state: LeaderboardState; startPeriod?: Period }) {
  const [period, setPeriod] = useState<Period>(startPeriod);
  return (
    <LeaderboardView
      state={state}
      period={period}
      onPeriod={setPeriod}
      onRetry={noop}
      currentUserId={ME}
    />
  );
}

function Detail({ isAdmin, isMember, league = LEAGUE }: { isAdmin: boolean; isMember: boolean; league?: LeagueInfo }) {
  return (
    <LeagueDetailView
      league={isAdmin ? league : { ...league, inviteCode: null }}
      members={MEMBERS}
      isMember={isMember}
      isAdmin={isAdmin}
      currentUserId={ME}
      leaderboard={<Board state={{ status: "ok", data: BOARD }} />}
      codeCopied={false}
      canShare={false}
      onShareCode={noop}
      starting={false}
      startError={null}
      onStart={noop}
      outsiderAction={
        <OutsiderActionView
          action={{ kind: "join" }}
          busy={false}
          error={null}
          now={SAMPLE_NOW}
          onJoin={noop}
          onRequest={noop}
          onWithdraw={noop}
        />
      }
      invitePanel={<InvitePanel state={{ status: "ok", friends: FRIENDS, memberCount: 8, maxMembers: 100 }} />}
      liveNow={<LiveNowView leagueId="l1" games={LIVE_NOW} viewerId={ME} />}
    />
  );
}

export function LeagueStates() {
  return (
    <div>
      <Frame title="/leagues, signed out">
        <LeaguesPitchView />
      </Frame>
      <Frame title="/leagues, no leagues yet">
        <Dashboard leagues={[]} />
      </Frame>
      <Frame title="/leagues, three leagues">
        <Dashboard leagues={MY_LEAGUES} />
      </Frame>
      <Frame title="/leagues, loading">
        <Dashboard leagues={null} />
      </Frame>
      <Frame title="/leagues, could not load">
        <Dashboard leagues={null} loadError="Could not load the leagues. Try again in a moment." />
      </Frame>

      <Frame title="/leagues, Invitations section (two invitations)">
        <Invitations invitations={INVITATIONS} />
      </Frame>
      <Frame title="/leagues, Invitations section (answering one, one error)">
        <Invitations
          invitations={INVITATIONS}
          busyId="i1"
          errors={{ i2: "That league is full. A league holds at most 100 players." }}
        />
      </Frame>
      <Frame title="/leagues, Invitations section (could not load)">
        <Invitations invitations={[]} loadError="Could not load your invitations. Try again in a moment." />
      </Frame>

      <Frame title="Invite friends panel (one invited, one long name)">
        <InvitePanel state={{ status: "ok", friends: FRIENDS, memberCount: 8, maxMembers: 100 }} />
      </Frame>
      <Frame title="Invite friends panel (full league, error line)">
        <InvitePanel
          state={{ status: "ok", friends: FRIENDS, memberCount: 100, maxMembers: 100 }}
          error="That league is full. A league holds at most 100 players."
        />
      </Frame>
      <Frame title="Invite friends panel (empty)">
        <InvitePanel state={{ status: "ok", friends: [], memberCount: 3, maxMembers: 100 }} />
      </Frame>
      <Frame title="Invite friends panel (loading)">
        <InvitePanel state={{ status: "loading" }} />
      </Frame>
      <Frame title="Invite friends panel (could not load)">
        <InvitePanel state={{ status: "error", message: "Could not load your friends. Try again in a moment." }} />
      </Frame>

      <Frame title="Find a player, Name tab (two players with the same name, one invited)">
        <FindPanel search={{ status: "ok", players: FOUND }} invitedIds={["f2"]} />
      </Frame>
      <Frame title="Find a player, Name tab (no match)">
        <FindPanel name="Nobody" search={{ status: "ok", players: [] }} />
      </Frame>
      <Frame title="Find a player, Name tab (searching)">
        <FindPanel search={{ status: "loading" }} />
      </Frame>
      <Frame title="Find a player, Name tab (rate limited)">
        <FindPanel search={{ status: "error", message: "Too many tries. Wait a minute and try again." }} />
      </Frame>
      <Frame title="Find a player, Name tab (invite failed)">
        <FindPanel
          search={{ status: "ok", players: FOUND }}
          inviteError="That player can not be invited right now."
        />
      </Frame>
      <Frame title="Find a player, Email tab (public league: link)">
        <FindPanel tab="email" email="friend@example.com" />
      </Frame>
      <Frame title="Find a player, Email tab (sent, invite-only league: code, copied)">
        <FindPanel
          tab="email"
          emailState={{ status: "sent" }}
          share={{ kind: "code", code: "a1b2c3d4e5f6" }}
          copied
        />
      </Frame>
      <Frame title="Find a player, Email tab (member of an invite-only league: ask the admin)">
        <FindPanel tab="email" emailState={{ status: "sending" }} email="friend@example.com" share={{ kind: "ask" }} />
      </Frame>
      <Frame title="Find a player, Email tab (bad address, rate limit)">
        <FindPanel
          tab="email"
          email="friend@"
          emailState={{ status: "error", message: "Check the email address and try again." }}
        />
      </Frame>

      <Frame title="/leagues/browse, empty">
        <PublicDirectoryView leagues={[]} loadError={null} joining={null} joinErrors={{}} onJoin={noop} />
      </Frame>
      <Frame title="/leagues/browse, results (one joining, one error)">
        <PublicDirectoryView
          leagues={PUBLIC_LEAGUES}
          loadError={null}
          joining="p1"
          joinErrors={{ p3: "Could not join that league. Try again in a moment." }}
          onJoin={noop}
        />
      </Frame>

      <Frame title="/leagues/new">
        <div className="mx-auto max-w-[44rem]">
          <CreateForm error={null} />
        </div>
      </Frame>
      <Frame title="/leagues/new, validation error">
        <div className="mx-auto max-w-[44rem]">
          <CreateForm error="Check the league name: it needs 1-40 characters." />
        </div>
      </Frame>

      <Frame title="/leagues/[id], owner">
        <Detail isAdmin isMember />
      </Frame>
      <Frame title="/leagues/[id], member">
        <Detail isAdmin={false} isMember />
      </Frame>
      <Frame title="/leagues/[id], visitor of a public league">
        <Detail isAdmin={false} isMember={false} league={{ ...LEAGUE, visibility: "public" }} />
      </Frame>
      <Frame title="/leagues/[id], not found / invite-only">
        <LeagueNotFoundView forbidden />
      </Frame>

      <LeaguePrivacyStates
        base={{
          league: LEAGUE,
          members: MEMBERS,
          leaderboard: <Board state={{ status: "ok", data: BOARD }} />,
          liveNow: <LiveNowView leagueId="l1" games={LIVE_NOW} viewerId={ME} />,
        }}
      />

      <Frame title="Leaderboard, eight rows (current player is third, fourth place is shared)">
        <Board state={{ status: "ok", data: BOARD }} />
      </Frame>
      <Frame title="Leaderboard, this year, you in first place">
        <Board
          startPeriod="year"
          state={{
            status: "ok",
            data: {
              period: "year",
              since: "2026-01-01T00:00:00.000Z",
              rows: BOARD.rows.map((r, i) => ({
                ...r,
                profileId: i === 0 ? ME : r.profileId === ME ? "p-other" : r.profileId,
              })),
            },
          }}
        />
      </Frame>
      <Frame title="Leaderboard, loading">
        <Board state={{ status: "loading" }} />
      </Frame>
      <Frame title="Leaderboard, empty">
        <Board state={{ status: "ok", data: { ...BOARD, rows: [] } }} />
      </Frame>
      <Frame title="Leaderboard, error">
        <Board state={{ status: "error", message: "Could not load the leaderboard. Try again in a moment." }} />
      </Frame>
    </div>
  );
}

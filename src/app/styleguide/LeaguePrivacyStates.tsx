"use client";

import { useState } from "react";
import { CreateLeagueFormView, type CreateLeagueValues } from "@/components/leagues/CreateLeagueFormView";
import { JoinRequestsQueueView } from "@/components/leagues/JoinRequestsQueueView";
import { LeagueDetailView, type LeagueInfo, type LeagueMember } from "@/components/leagues/LeagueDetailView";
import { LeagueSettingsView } from "@/components/leagues/LeagueSettingsView";
import { OutsiderActionView } from "@/components/leagues/OutsiderActionView";
import {
  ProfileLeaguesSettingsView,
  ProfileLeaguesView,
  ShowOnProfileView,
  type ProfileLeaguesSettingsState,
} from "@/components/leagues/ProfileLeaguesViews";
import { YourRequestsView } from "@/components/leagues/YourRequestsView";
import {
  GO_PUBLIC_COPY,
  RAIL_PUBLIC_COPY,
  leavePublicCopy,
  outsiderKey,
  type JoinRequestRow,
  type LeagueAccessView,
  type LeagueVisibility,
  type MyJoinRequest,
  type OutsiderKey,
  type ProfileLeague,
  type RequestState,
} from "@/lib/leagues/privacy";

/**
 * League privacy tiers (spec 2026-11-20): the outsider page at each level, the admin's settings and
 * confirmation sheets, the request queue, "Your requests", the profile listing and the show-on-profile
 * switches, with sample props. Narrow the window to 375 (or turn it to landscape) for the phone layouts.
 */

const noop = () => {};
const NOW = new Date("2026-11-20T12:00:00Z");

export interface PrivacyBase {
  league: LeagueInfo;
  members: LeagueMember[];
  leaderboard: React.ReactNode;
  liveNow: React.ReactNode;
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-10">
      <h3 className="mb-3 font-ft-body text-[15px] font-bold uppercase tracking-[0.08em] text-ft-text/70">{title}</h3>
      <div className="rounded-[24px] border-[3px] border-dashed border-ft-text/30 p-4 min-[900px]:p-6">{children}</div>
    </div>
  );
}

const CLOSED: LeagueAccessView = {
  roster: "shown",
  standings: false,
  rulesetVisible: false,
  live: false,
  rail: false,
  chatSend: false,
  joinKey: "none",
};

function accessFor(level: LeagueVisibility, railConfirmed: boolean): LeagueAccessView {
  if (level === "public") {
    return { roster: "all", standings: true, rulesetVisible: true, live: railConfirmed, rail: railConfirmed, chatSend: railConfirmed, joinKey: "join" };
  }
  return { ...CLOSED, joinKey: level === "request" ? "request" : "none" };
}

function Outsider({
  base,
  level,
  state,
  railConfirmed = false,
  error = null,
  busy = false,
  memberCount,
  listed,
}: {
  base: PrivacyBase;
  level: LeagueVisibility;
  state: RequestState;
  railConfirmed?: boolean;
  error?: string | null;
  busy?: boolean;
  memberCount: number;
  /** How many members show the league (the roster an outsider sees). */
  listed: number;
}) {
  const access = accessFor(level, railConfirmed);
  const key: OutsiderKey = outsiderKey(level, access.joinKey, state);
  return (
    <LeagueDetailView
      league={{ ...base.league, visibility: level, inviteCode: null, rulesetSummary: access.rulesetVisible ? base.league.rulesetSummary : null }}
      members={level === "public" ? base.members : base.members.slice(0, listed)}
      isMember={false}
      isAdmin={false}
      viewer="outsider"
      access={access}
      memberCount={memberCount}
      currentUserId="p-me"
      leaderboard={base.leaderboard}
      liveNow={base.liveNow}
      codeCopied={false}
      canShare={false}
      onShareCode={noop}
      starting={false}
      startError={null}
      onStart={noop}
      outsiderAction={
        <OutsiderActionView action={key} busy={busy} error={error} now={NOW} onJoin={noop} onRequest={noop} onWithdraw={noop} />
      }
    />
  );
}

function AdminPage({ base, level, railPending }: { base: PrivacyBase; level: LeagueVisibility; railPending?: boolean }) {
  return (
    <LeagueDetailView
      league={{ ...base.league, visibility: level }}
      members={base.members}
      isMember
      isAdmin
      viewer="admin"
      access={{ ...accessFor("public", true), joinKey: "leave" }}
      memberCount={base.members.length}
      currentUserId="p-me"
      leaderboard={base.leaderboard}
      liveNow={base.liveNow}
      codeCopied={false}
      canShare={false}
      onShareCode={noop}
      starting={false}
      startError={null}
      onStart={noop}
      settings={
        <LeagueSettingsView
          current={level}
          railPending={!!railPending}
          busy={false}
          error={null}
          notice={null}
          pendingLevel={null}
          railOpen={false}
          sheet={null}
          onSelect={noop}
          onConfirm={noop}
          onCancel={noop}
          onRailAsk={noop}
        />
      }
      requests={level === "request" ? <Queue requests={REQUESTS} /> : undefined}
      profileSwitch={<ShowOnProfileView on busy={false} error={null} onToggle={noop} />}
    />
  );
}

function Settings({
  current,
  railPending = false,
  sheet = null,
  pendingLevel = null,
  railOpen = false,
  busy = false,
  error = null,
  notice = null,
}: {
  current: LeagueVisibility;
  railPending?: boolean;
  sheet?: ReturnType<typeof leavePublicCopy> | null;
  pendingLevel?: LeagueVisibility | null;
  railOpen?: boolean;
  busy?: boolean;
  error?: string | null;
  notice?: string | null;
}) {
  return (
    <LeagueSettingsView
      current={current}
      railPending={railPending}
      busy={busy}
      error={error}
      notice={notice}
      pendingLevel={pendingLevel}
      railOpen={railOpen}
      sheet={sheet}
      onSelect={noop}
      onConfirm={noop}
      onCancel={noop}
      onRailAsk={noop}
      sheetInline
    />
  );
}

const REQUESTS: JoinRequestRow[] = [
  { id: "r1", createdAt: "2026-11-20T08:00:00Z", player: { name: "Marnie", avatar: "marnie", memberSince: "2026-03-02T10:00:00Z", gamesPlayed: 41 } },
  { id: "r2", createdAt: "2026-11-17T08:00:00Z", player: { name: "A player with a rather long display name that wraps", avatar: "frog", memberSince: "2026-11-10T10:00:00Z", gamesPlayed: 0 } },
  { id: "r3", createdAt: "2026-11-01T08:00:00Z", player: { name: null, avatar: null, memberSince: "2026-06-01T10:00:00Z", gamesPlayed: 7 } },
];

function Queue({
  requests,
  loadError = null,
  busyId = null,
  errors = {},
}: {
  requests: JoinRequestRow[] | null;
  loadError?: string | null;
  busyId?: string | null;
  errors?: Record<string, string>;
}) {
  return (
    <JoinRequestsQueueView requests={requests} loadError={loadError} busyId={busyId} errors={errors} now={NOW} onAccept={noop} onDecline={noop} />
  );
}

const MY_REQUESTS: MyJoinRequest[] = [
  { id: "m1", leagueId: "l1", leagueName: "Friday Night Carnage", status: "pending", createdAt: "2026-11-18T08:00:00Z" },
  { id: "m2", leagueId: "l2", leagueName: "Office Shitheads", status: "declined", createdAt: "2026-11-10T08:00:00Z", cooldownUntil: "2026-11-26T08:00:00Z" },
];

const PROFILE_LEAGUES: ProfileLeague[] = [
  { id: "l1", name: "Friday Night Carnage", level: "request" },
  { id: "l2", name: "Office Shitheads", level: "public" },
  { id: "l3", name: "A league with a very long name that keeps going and going", level: "invite_only" },
];

function Switch({ start, error = null }: { start: boolean; error?: string | null }) {
  const [on, setOn] = useState(start);
  return <ShowOnProfileView on={on} busy={false} error={error} onToggle={() => setOn((v) => !v)} />;
}

const ACCOUNT_OK: ProfileLeaguesSettingsState = {
  kind: "ok",
  rows: [
    { id: "l1", name: "Friday Night Carnage", visibility: "request", showOnProfile: true },
    { id: "l2", name: "Office Shitheads", visibility: "public", showOnProfile: true },
    { id: "l3", name: "A league with a very long name that keeps going and going", visibility: "invite_only", showOnProfile: false },
  ],
};

function AccountLeagues({ state, errors = {} }: { state: ProfileLeaguesSettingsState; errors?: Record<string, string> }) {
  return (
    <div className="mx-auto max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624]">
      <ProfileLeaguesSettingsView state={state} busyId={null} errors={errors} onToggle={noop} />
    </div>
  );
}

function CreateWithSheet() {
  const [values] = useState<CreateLeagueValues>({
    name: "Friday night carnage",
    visibility: "public",
    ruleset: "standard",
    custom: null,
    stealing: false,
    saved: null,
    turnSeconds: 60,
    prison: {},
  });
  return (
    <CreateLeagueFormView
      values={values}
      prisonRules={[]}
      onChange={noop}
      onTogglePrison={noop}
      onLevelChange={noop}
      submitting={false}
      error={null}
      onSubmit={(e) => e.preventDefault()}
      confirmingPublic
      sheetInline
      onConfirmPublic={noop}
      onCancelPublic={noop}
    />
  );
}

export function LeaguePrivacyStates({ base }: { base: PrivacyBase }) {
  const none: RequestState = { kind: "none" };
  return (
    <div>
      <h2 className="mb-6 font-ft-display text-[28px] font-normal leading-none text-ft-gold">League privacy tiers</h2>

      <Frame title="Outsider, Invite only (name and shown members only, no key)">
        <Outsider base={base} level="invite_only" state={none} memberCount={8} listed={2} />
      </Frame>
      <Frame title="Outsider, Invite only (nobody shows the league)">
        <Outsider base={base} level="invite_only" state={none} memberCount={8} listed={0} />
      </Frame>
      <Frame title="Outsider, By request (Request to join)">
        <Outsider base={base} level="request" state={none} memberCount={8} listed={3} />
      </Frame>
      <Frame title="Outsider, By request (request failed: already waiting at the cap)">
        <Outsider
          base={base}
          level="request"
          state={none}
          memberCount={8}
          listed={3}
          error="You have 10 requests waiting. Wait for answers or withdraw one."
        />
      </Frame>
      <Frame title="Outsider, By request (Requested, Withdraw)">
        <Outsider base={base} level="request" state={{ kind: "requested", requestId: "m1" }} memberCount={8} listed={3} />
      </Frame>
      <Frame title="Outsider, By request (Declined until the cooldown ends)">
        <Outsider base={base} level="request" state={{ kind: "declined", until: "2026-11-24T08:00:00Z" }} memberCount={8} listed={3} />
      </Frame>
      <Frame title="Outsider, Public (Join; standings open, Live now off until the admin confirms)">
        <Outsider base={base} level="public" state={none} memberCount={8} listed={8} />
      </Frame>
      <Frame title="Outsider, Public with watching confirmed (Join, standings, Live now)">
        <Outsider base={base} level="public" state={none} railConfirmed memberCount={8} listed={8} />
      </Frame>

      <Frame title="Outsider keys, by state (join, request, requested busy, declined)">
        <div className="grid gap-6 min-[900px]:grid-cols-2">
          {(
            [
              { kind: "join" },
              { kind: "request" },
              { kind: "requested" },
              { kind: "declined", until: "2026-11-21T08:00:00Z" },
            ] as OutsiderKey[]
          ).map((a) => (
            <div key={a.kind} className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-5 text-ft-ink">
              <OutsiderActionView action={a} busy={a.kind === "requested"} error={null} now={NOW} onJoin={noop} onRequest={noop} onWithdraw={noop} />
            </div>
          ))}
        </div>
      </Frame>

      <Frame title="Admin page, By request (settings card, request queue, profile switch)">
        <AdminPage base={base} level="request" />
      </Frame>
      <Frame title="Admin page, existing Public league (one-time watching prompt)">
        <AdminPage base={base} level="public" railPending />
      </Frame>

      <Frame title="Settings, Invite only">
        <Settings current="invite_only" />
      </Frame>
      <Frame title="Settings, By request (saved line)">
        <Settings current="request" notice="Saved. This league is now By request." />
      </Frame>
      <Frame title="Settings, Public, watching not yet confirmed">
        <Settings current="public" railPending />
      </Frame>
      <Frame title="Settings, error line">
        <Settings current="invite_only" error="Only the league admin can do that." />
      </Frame>
      <Frame title="Confirmation sheet, going Public">
        <Settings current="invite_only" pendingLevel="public" sheet={GO_PUBLIC_COPY} />
      </Frame>
      <Frame title="Confirmation sheet, going Public (saving, then an error)">
        <Settings
          current="request"
          pendingLevel="public"
          sheet={GO_PUBLIC_COPY}
          busy
          error="Too many tries. Wait a minute and try again."
        />
      </Frame>
      <Frame title="Confirmation sheet, leaving Public for By request">
        <Settings current="public" pendingLevel="request" sheet={leavePublicCopy("request")} />
      </Frame>
      <Frame title="Confirmation sheet, leaving Public for Invite only">
        <Settings current="public" pendingLevel="invite_only" sheet={leavePublicCopy("invite_only")} />
      </Frame>
      <Frame title="Confirmation sheet, let outsiders watch (existing Public league)">
        <Settings current="public" railPending railOpen sheet={RAIL_PUBLIC_COPY} />
      </Frame>
      <Frame title="/leagues/new, confirming Public">
        <div className="mx-auto max-w-[44rem]">
          <CreateWithSheet />
        </div>
      </Frame>

      <Frame title="Join requests, three waiting (one name removed, one new account)">
        <Queue requests={REQUESTS} />
      </Frame>
      <Frame title="Join requests, answering one, one error">
        <Queue requests={REQUESTS} busyId="r1" errors={{ r2: "This league is full. A league holds at most 100 players." }} />
      </Frame>
      <Frame title="Join requests, empty">
        <Queue requests={[]} />
      </Frame>
      <Frame title="Join requests, loading">
        <Queue requests={null} />
      </Frame>
      <Frame title="Join requests, could not load">
        <Queue requests={null} loadError="Could not load the join requests. Try again in a moment." />
      </Frame>

      <Frame title="/leagues, Your requests (one waiting, one declined)">
        <YourRequestsView requests={MY_REQUESTS} loadError={null} busyId={null} errors={{}} now={NOW} onWithdraw={noop} />
      </Frame>
      <Frame title="/leagues, Your requests (withdrawing, one error)">
        <YourRequestsView
          requests={MY_REQUESTS}
          loadError={null}
          busyId="m1"
          errors={{ m1: "That request is no longer there. Reload the page." }}
          now={NOW}
          onWithdraw={noop}
        />
      </Frame>
      <Frame title="/leagues, Your requests (could not load)">
        <YourRequestsView requests={[]} loadError="Could not load your requests. Try again in a moment." busyId={null} errors={{}} now={NOW} onWithdraw={noop} />
      </Frame>

      <Frame title="Profile, leagues listing (three leagues, one long name)">
        <div className="mx-auto max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624]">
          <ProfileLeaguesView leagues={PROFILE_LEAGUES} name="Marnie" />
        </div>
      </Frame>
      <Frame title="Profile, leagues listing (none shown)">
        <div className="mx-auto max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624]">
          <ProfileLeaguesView leagues={[]} name="Marnie" />
        </div>
      </Frame>

      <Frame title="Show on my profile switch (on, off, error)">
        <div className="mx-auto grid max-w-[34rem] gap-4 rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink">
          <Switch start />
          <Switch start={false} />
          <Switch start error="Could not save that choice. Try again in a moment." />
        </div>
      </Frame>
      <Frame title="/account, Leagues on your profile (shown and hidden)">
        <AccountLeagues state={ACCOUNT_OK} />
      </Frame>
      <Frame title="/account, Leagues on your profile (loading, error, one failed save)">
        <div className="grid gap-6">
          <AccountLeagues state={{ kind: "loading" }} />
          <AccountLeagues state={{ kind: "error", message: "Could not load the leagues. Try again in a moment." }} />
          <AccountLeagues state={ACCOUNT_OK} errors={{ l2: "Could not save that choice. Try again in a moment." }} />
        </div>
      </Frame>
    </div>
  );
}

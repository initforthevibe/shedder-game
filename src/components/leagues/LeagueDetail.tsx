"use client";

import { displayText, isCleanCopyNow } from "@/lib/copy/clean";
import { useState, useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics/track";
import { capKindOf, leagueErrorMessage, readJson } from "@/lib/leagues/view";
import { InvitePanel } from "@/components/invites/InvitePanel";
import { CARD_CLASS } from "@/components/auth/fields";
import { leagueInviteUrl } from "@/lib/invites/share";
import { closedAccess, outsiderKey, requestStateFor, type LeagueAccessView, type LeagueViewer, type RequestState } from "@/lib/leagues/privacy";
import { fetchMyRequests, requestToJoin, withdrawJoinRequest } from "@/lib/leagues/requestsClient";
import InviteFriendsPanel from "./InviteFriendsPanel";
import Leaderboard from "./Leaderboard";
import { LiveNowStrip } from "./LiveNowStrip";
import { LeagueDetailView, type LeagueInfo, type LeagueMember } from "./LeagueDetailView";
import JoinRequestsQueue from "./JoinRequestsQueue";
import LeagueSettings from "./LeagueSettings";
import { OutsiderActionView } from "./OutsiderActionView";
import { ShowOnProfileSwitch } from "./ProfileLeaguesContainers";

interface LeagueDetailProps {
  league: LeagueInfo;
  members: LeagueMember[];
  isMember: boolean;
  isAdmin: boolean;
  currentUserId: string;
  /** From the viewer-shaped detail (spec section 3). Absent: the page is as for a member or an admin. */
  viewer?: LeagueViewer;
  access?: LeagueAccessView;
  memberCount?: number | null;
  /** The member's own "show on my profile" choice; null when it is not known (no switch is drawn). */
  showOnProfile?: boolean | null;
  /** Outsiders may watch (public and confirmed). Drives the admin's one-time prompt. */
  railPublic?: boolean;
  /** The viewer's own join request, from the loader (outsider of a By request league). */
  request?: RequestState;
}

const noSubscribe = () => () => {};
const canShareNow = () => typeof navigator !== "undefined" && !!navigator.share;

/** Data and actions for /leagues/[id]; the markup lives in LeagueDetailView. */
export default function LeagueDetail({
  league,
  members,
  isMember,
  isAdmin,
  currentUserId,
  viewer,
  access,
  memberCount = null,
  showOnProfile = null,
  railPublic = false,
  request = { kind: "none" },
}: LeagueDetailProps) {
  const router = useRouter();
  const may = access ?? closedAccess(viewer ?? (isMember ? "member" : "outsider"));

  // Invite code copy/share. Web Share exists only in the browser, so the server render says no.
  const [codeCopied, setCodeCopied] = useState(false);
  const canShare = useSyncExternalStore(noSubscribe, canShareNow, () => false);

  const handleShareCode = useCallback(async () => {
    if (!league.inviteCode) return;
    try {
      if (canShare) {
        await navigator.share({
          title: displayText(`Join ${league.name} on Shithead!`, isCleanCopyNow()),
          text: `Invite code: ${league.inviteCode}`,
        });
      } else {
        await navigator.clipboard.writeText(league.inviteCode);
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 2000);
      }
    } catch {
      // dismissed — no-op
    }
  }, [league.inviteCode, league.name, canShare]);

  // Start a league game
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function handleStartGame() {
    setStarting(true);
    setStartError(null);
    try {
      const res = await fetch(`/api/leagues/${league.id}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = res.ok ? ((await readJson(res)) as { id?: string } | null) : null;
      if (!json?.id) {
        setStartError(leagueErrorMessage("start", res.status));
        return;
      }
      track("room_created", {
        ruleset: league.rulesetSummary?.preset ?? "basic",
        turn_seconds: league.rulesetSummary?.turnSeconds ?? 0,
        league: true,
      });
      router.push(`/room/${json.id}`);
    } catch {
      setStartError(leagueErrorMessage("start", "network"));
    } finally {
      setStarting(false);
    }
  }

  // Join a public league
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  async function handleJoin() {
    setJoining(true);
    setJoinError(null);
    try {
      const res = await fetch(`/api/leagues/${league.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const cap = res.status === 409 ? capKindOf(await readJson(res)) : null;
        setJoinError(leagueErrorMessage("join", res.status, cap));
        return;
      }
      router.refresh();
    } catch {
      setJoinError(leagueErrorMessage("join", "network"));
    } finally {
      setJoining(false);
    }
  }

  // Ask to join a By request league (the server decides; the screen only reflects the answer).
  const [requestState, setRequestState] = useState<RequestState>(request);
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [now] = useState(() => new Date());

  async function handleRequest() {
    setRequestBusy(true);
    setRequestError(null);
    const r = await requestToJoin(league.id);
    if (!r.ok) {
      setRequestBusy(false);
      setRequestError(leagueErrorMessage("request", r.status, r.cap, r.code));
      // The league became public meanwhile: reload so the Join key shows.
      if (r.code === "use_join") router.refresh();
      return;
    }
    if (r.status === "member") {
      setRequestBusy(false);
      router.refresh();
      return;
    }
    track("league_request_sent");
    // Read the new request back: its id is what Withdraw needs.
    const list = await fetchMyRequests();
    setRequestBusy(false);
    setRequestState(list.ok ? requestStateFor(list.requests, league.id, new Date()) : { kind: "requested", requestId: "" });
  }

  async function handleWithdraw() {
    setRequestBusy(true);
    setRequestError(null);
    let id = requestState.kind === "requested" ? requestState.requestId : "";
    if (!id) {
      const list = await fetchMyRequests();
      const state = list.ok ? requestStateFor(list.requests, league.id, new Date()) : null;
      id = state?.kind === "requested" ? state.requestId : "";
    }
    const r = id ? await withdrawJoinRequest(id) : null;
    setRequestBusy(false);
    if (!r || !r.ok) {
      setRequestError(leagueErrorMessage("withdrawRequest", r ? r.status : 404, r ? r.cap : null, r ? r.code : null));
      return;
    }
    setRequestState({ kind: "none" });
  }

  // The link to send outside the platform (DEV-589): a public league shares its page, an invite-only
  // one the code link, and only its admin has the code. Everyone else is told who can share it.
  const sharePath = leagueInviteUrl("", league);
  const action = outsiderKey(league.visibility, may.joinKey, requestState);
  const me = members.find((member) => member.profileId === currentUserId);
  const sharePanel = sharePath ? (
    <InvitePanel kind="league" path={sharePath} leagueName={league.name} inviterName={me?.displayName ?? undefined} />
  ) : (
    <section className={CARD_CLASS}>
      <h2 className="font-ft-display text-[28px] font-normal leading-none">Invite friends</h2>
      <p className="mt-2 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/80">
        Only the league admin can send this league&apos;s join link.
      </p>
    </section>
  );

  return (
    <LeagueDetailView
      league={league}
      members={members}
      isMember={isMember}
      isAdmin={isAdmin}
      currentUserId={currentUserId}
      viewer={viewer}
      access={access}
      memberCount={memberCount}
      leaderboard={<Leaderboard leagueId={league.id} currentUserId={currentUserId} />}
      liveNow={<LiveNowStrip leagueId={league.id} viewerId={currentUserId} isMember={isMember} />}
      codeCopied={codeCopied}
      canShare={canShare}
      onShareCode={handleShareCode}
      starting={starting}
      startError={startError}
      onStart={handleStartGame}
      outsiderAction={
        <OutsiderActionView
          action={action}
          busy={action.kind === "join" ? joining : requestBusy}
          error={action.kind === "join" ? joinError : requestError}
          now={now}
          onJoin={handleJoin}
          onRequest={() => void handleRequest()}
          onWithdraw={() => void handleWithdraw()}
        />
      }
      settings={<LeagueSettings leagueId={league.id} visibility={league.visibility} railPublic={railPublic} />}
      requests={league.visibility === "request" ? <JoinRequestsQueue leagueId={league.id} /> : undefined}
      profileSwitch={showOnProfile === null ? undefined : <ShowOnProfileSwitch leagueId={league.id} initial={showOnProfile} />}
      invitePanel={
        <div className="space-y-12">
          {sharePanel}
          <InviteFriendsPanel
            leagueId={league.id}
            share={
              league.visibility !== "invite_only"
                ? { kind: "link" }
                : league.inviteCode
                  ? { kind: "code", code: league.inviteCode }
                  : { kind: "ask" }
            }
          />
        </div>
      }
    />
  );
}

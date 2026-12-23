"use client";

import { useCallback, useEffect, useState } from "react";
import type { InvitableRow } from "@/lib/leagues/invites";
import { fetchInvitable, sendInvite, withdrawInviteRequest } from "@/lib/leagues/invitesClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import FindPlayerPanel from "./FindPlayerPanel";
import type { ShareInfo } from "./FindPlayerPanelView";
import { InviteFriendsPanelView, type InvitePanelState } from "./InviteFriendsPanelView";

/** Data and actions for the invite panel of a league page; the markup is InviteFriendsPanelView. */
export default function InviteFriendsPanel({
  leagueId,
  share,
}: {
  leagueId: string;
  /** How a player without an account joins (the league link, the code, or ask the admin). */
  share: ShareInfo;
}) {
  const [state, setState] = useState<InvitePanelState>({ status: "loading" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetchInvitable(leagueId);
    setState(
      r.ok
        ? { status: "ok", friends: r.friends, memberCount: r.memberCount, maxMembers: r.maxMembers }
        : { status: "error", message: leagueErrorMessage("invitable", r.status) },
    );
  }, [leagueId]);

  useEffect(() => {
    // Fetching on mount is this panel's job; the state is set when the request answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function setInviteId(friendId: string, inviteId: string | null) {
    setState((s) =>
      s.status === "ok"
        ? { ...s, friends: s.friends.map((f) => (f.id === friendId ? { ...f, inviteId } : f)) }
        : s,
    );
  }

  async function invite(friend: InvitableRow) {
    setBusyId(friend.id);
    setError(null);
    const r = await sendInvite(leagueId, friend.id);
    setBusyId(null);
    if (r.ok) setInviteId(friend.id, r.inviteId);
    else setError(leagueErrorMessage("invite", r.status, r.cap));
  }

  async function withdraw(friend: InvitableRow) {
    if (!friend.inviteId) return;
    setBusyId(friend.id);
    setError(null);
    const r = await withdrawInviteRequest(leagueId, friend.inviteId);
    setBusyId(null);
    // A 404 means it is already gone (answered or withdrawn elsewhere): show it as not invited.
    if (r.ok || r.status === 404) setInviteId(friend.id, null);
    if (!r.ok) setError(leagueErrorMessage("withdraw", r.status, r.cap));
  }

  return (
    <InviteFriendsPanelView
      state={state}
      busyId={busyId}
      error={error}
      onInvite={(f) => void invite(f)}
      onWithdraw={(f) => void withdraw(f)}
      find={<FindPlayerPanel leagueId={leagueId} share={share} onInvited={() => void load()} />}
      onRetry={() => {
        setState({ status: "loading" });
        void load();
      }}
    />
  );
}

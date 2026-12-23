"use client";

import { useState } from "react";
import type { FoundPlayer } from "@/lib/leagues/findPlayer";
import { findPlayers, inviteByEmail, sendInvite } from "@/lib/leagues/invitesClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import {
  FindPlayerPanelView,
  type EmailState,
  type FindTab,
  type NameSearchState,
  type ShareInfo,
} from "./FindPlayerPanelView";

/** Data and actions for "Find a player" (DEV-586); the markup is FindPlayerPanelView. */
export default function FindPlayerPanel({
  leagueId,
  share,
  onInvited,
}: {
  leagueId: string;
  share: ShareInfo;
  /** Called after an invitation went out, so the friends list can refresh. */
  onInvited: () => void;
}) {
  const [tab, setTab] = useState<FindTab>("name");
  const [name, setName] = useState("");
  const [search, setSearch] = useState<NameSearchState>({ status: "idle" });
  const [invitedIds, setInvitedIds] = useState<ReadonlySet<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [emailState, setEmailState] = useState<EmailState>({ status: "idle" });
  const [copied, setCopied] = useState(false);

  async function runSearch() {
    setSearch({ status: "loading" });
    setInviteError(null);
    const r = await findPlayers(leagueId, name.trim());
    setSearch(
      r.ok
        ? { status: "ok", players: r.players }
        : { status: "error", message: leagueErrorMessage("find", r.status, r.cap) },
    );
  }

  async function invite(p: FoundPlayer) {
    setBusyId(p.id);
    setInviteError(null);
    const r = await sendInvite(leagueId, p.id);
    setBusyId(null);
    if (r.ok) {
      setInvitedIds((s) => new Set(s).add(p.id));
      onInvited();
    } else {
      setInviteError(leagueErrorMessage("invite", r.status, r.cap));
    }
  }

  async function sendEmail() {
    setEmailState({ status: "sending" });
    const r = await inviteByEmail(leagueId, email.trim());
    if (r.ok) {
      setEmailState({ status: "sent" });
      setEmail("");
      onInvited();
    } else {
      setEmailState({ status: "error", message: leagueErrorMessage("inviteEmail", r.status, r.cap) });
    }
  }

  async function copy() {
    const text = share.kind === "code" ? share.code : share.kind === "link" ? `${window.location.origin}/leagues/${leagueId}` : "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: nothing to do
    }
  }

  return (
    <FindPlayerPanelView
      tab={tab}
      onTab={setTab}
      name={name}
      onNameChange={setName}
      onSearch={() => void runSearch()}
      search={search}
      invitedIds={invitedIds}
      busyId={busyId}
      inviteError={inviteError}
      email={email}
      onEmailChange={(v) => {
        setEmail(v);
        if (emailState.status !== "idle" && emailState.status !== "sending") setEmailState({ status: "idle" });
      }}
      onSendEmail={() => void sendEmail()}
      emailState={emailState}
      share={share}
      copied={copied}
      onCopy={() => void copy()}
      onInvite={(p) => void invite(p)}
    />
  );
}

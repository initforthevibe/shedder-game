"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics/track";
import {
  GO_PUBLIC_COPY,
  RAIL_PUBLIC_COPY,
  VISIBILITY_LABEL,
  leavePublicCopy,
  levelChange,
  type ConfirmCopy,
  type LeagueVisibility,
} from "@/lib/leagues/privacy";
import { patchLeague, type Fail, type LevelPatch } from "@/lib/leagues/requestsClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import { LeagueSettingsView } from "./LeagueSettingsView";

/**
 * Data and actions for the admin's "Who can join" card. Going Public and leaving Public always ask first
 * (the server asks too: a 409 `confirm_required` means "show the sheet"); moving between Invite only and
 * By request saves at once. A saved change reloads the page data.
 */
export default function LeagueSettings({
  leagueId,
  visibility,
  railPublic,
}: {
  leagueId: string;
  visibility: LeagueVisibility;
  railPublic: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<LeagueVisibility | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sheet: ConfirmCopy | null = railOpen
    ? RAIL_PUBLIC_COPY
    : pending
      ? pending === "public"
        ? GO_PUBLIC_COPY
        : leavePublicCopy(pending)
      : null;

  function close() {
    setPending(null);
    setRailOpen(false);
    setError(null);
  }

  async function save(patch: LevelPatch, after: string, to?: LeagueVisibility) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const r = await patchLeague(leagueId, patch);
    setBusy(false);
    if (!r.ok) {
      setError(failure(r));
      return;
    }
    if (to) track("league_level_changed", { to });
    setNotice(after);
    close();
    router.refresh();
  }

  function onSelect(level: LeagueVisibility) {
    setNotice(null);
    const kind = levelChange(visibility, level);
    if (kind === "same") return;
    if (kind === "plain") {
      void save({ visibility: level }, `Saved. This league is now ${VISIBILITY_LABEL[level]}.`, level);
      return;
    }
    setError(null);
    setPending(level);
  }

  function onConfirm() {
    if (railOpen) {
      void save({ railPublic: true }, "Saved. Players with an account can now watch your live games.");
      return;
    }
    if (!pending) return;
    void save(
      { visibility: pending, confirm: pending === "public" ? "public" : "downgrade" },
      `Saved. This league is now ${VISIBILITY_LABEL[pending]}.`,
      pending,
    );
  }

  return (
    <LeagueSettingsView
      current={visibility}
      railPending={visibility === "public" && !railPublic}
      busy={busy}
      error={error}
      notice={notice}
      pendingLevel={pending}
      railOpen={railOpen}
      sheet={sheet}
      onSelect={onSelect}
      onConfirm={onConfirm}
      onCancel={close}
      onRailAsk={() => {
        setError(null);
        setNotice(null);
        setRailOpen(true);
      }}
    />
  );
}

function failure(r: Fail): string {
  // `confirm_required` only means the server wants the sheet; the sheet is already open, so a repeat is a plain failure.
  return leagueErrorMessage("setLevel", r.status, r.cap, r.code);
}

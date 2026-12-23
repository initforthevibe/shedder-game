"use client";

import { useEffect, useState } from "react";
import { myProfileLeaguesOf } from "@/lib/leagues/privacy";
import { setShowOnProfile } from "@/lib/leagues/requestsClient";
import { leagueErrorMessage, readJson } from "@/lib/leagues/view";
import { ProfileLeaguesSettingsView, ShowOnProfileView, type ProfileLeaguesSettingsState } from "./ProfileLeaguesViews";

/** A member's own switch on the league page. The choice is optimistic and rolls back on a failure. */
export function ShowOnProfileSwitch({ leagueId, initial }: { leagueId: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (busy) return;
    const next = !on;
    setBusy(true);
    setError(null);
    setOn(next);
    const r = await setShowOnProfile(leagueId, next);
    if (!r.ok) {
      setOn(!next);
      setError(leagueErrorMessage("showOnProfile", r.status, r.cap, r.code));
    }
    setBusy(false);
  }

  return <ShowOnProfileView on={on} busy={busy} error={error} onToggle={() => void toggle()} />;
}

/** The account page's "Leagues on your profile" section. Reads `/api/leagues/mine`; rows without a choice are left out. */
export function ProfileLeaguesSettings() {
  const [state, setState] = useState<ProfileLeaguesSettingsState>({ kind: "loading" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    fetch("/api/leagues/mine")
      .then(async (res) => {
        const json = res.ok ? await readJson(res) : null;
        if (cancelled) return;
        if (!json) setState({ kind: "error", message: leagueErrorMessage("load", res.status) });
        else setState({ kind: "ok", rows: myProfileLeaguesOf(json) });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "error", message: leagueErrorMessage("load", "network") });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle(id: string) {
    if (busyId || state.kind !== "ok") return;
    const row = state.rows.find((r) => r.id === id);
    if (!row) return;
    const next = !row.showOnProfile;
    const apply = (value: boolean) =>
      setState((s) => (s.kind === "ok" ? { kind: "ok", rows: s.rows.map((r) => (r.id === id ? { ...r, showOnProfile: value } : r)) } : s));
    setBusyId(id);
    setErrors((e) => ({ ...e, [id]: "" }));
    apply(next);
    const r = await setShowOnProfile(id, next);
    if (!r.ok) {
      apply(!next);
      setErrors((e) => ({ ...e, [id]: leagueErrorMessage("showOnProfile", r.status, r.cap, r.code) }));
    }
    setBusyId(null);
  }

  return <ProfileLeaguesSettingsView state={state} busyId={busyId} errors={errors} onToggle={(id) => void toggle(id)} />;
}

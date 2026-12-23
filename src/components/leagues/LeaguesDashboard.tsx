"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { INVITE_CODE_LENGTH, capKindOf, leagueErrorMessage, normaliseInviteCode, readJson } from "@/lib/leagues/view";
import InvitationsSection from "./InvitationsSection";
import YourRequestsSection from "./YourRequestsSection";
import { LeaguesDashboardView, type MyLeague } from "./LeaguesDashboardView";

/** Data and actions for /leagues; the markup lives in LeaguesDashboardView. */
export default function LeaguesDashboard() {
  const router = useRouter();
  const [leagues, setLeagues] = useState<MyLeague[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Join by code state
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/leagues/mine")
      .then(async (r) => {
        if (!r.ok) return setLoadError(leagueErrorMessage("load", r.status));
        const json = (await readJson(r)) as { leagues?: MyLeague[] } | null;
        if (json?.leagues) setLeagues(json.leagues);
        else setLoadError(leagueErrorMessage("load", r.status));
      })
      .catch(() => setLoadError(leagueErrorMessage("load", "network")));
  }, []);

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const normalised = normaliseInviteCode(code);
    if (normalised.length !== INVITE_CODE_LENGTH) return;
    setJoining(true);
    setJoinError(null);
    try {
      const res = await fetch("/api/leagues/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalised }),
      });
      const json = (await readJson(res)) as { id?: string } | null;
      if (!res.ok) {
        setJoinError(leagueErrorMessage("joinCode", res.status, res.status === 409 ? capKindOf(json) : null));
        return;
      }
      if (!json?.id) {
        setJoinError(leagueErrorMessage("joinCode", res.status));
        return;
      }
      router.push(`/leagues/${json.id}`);
    } catch {
      setJoinError(leagueErrorMessage("joinCode", "network"));
    } finally {
      setJoining(false);
    }
  }

  return (
    <LeaguesDashboardView
      leagues={leagues}
      loadError={loadError}
      code={code}
      onCodeChange={(value) => setCode(normaliseInviteCode(value))}
      joining={joining}
      joinError={joinError}
      onJoin={handleJoinByCode}
      invitations={<InvitationsSection />}
      yourRequests={<YourRequestsSection />}
    />
  );
}

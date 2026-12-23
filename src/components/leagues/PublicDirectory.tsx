"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { leagueErrorMessage, readJson } from "@/lib/leagues/view";
import { PublicDirectoryView, type PublicLeague } from "./PublicDirectoryView";

/** Data and actions for /leagues/browse; the markup lives in PublicDirectoryView. */
export default function PublicDirectory() {
  const router = useRouter();
  const [leagues, setLeagues] = useState<PublicLeague[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null); // league id being joined
  const [joinErrors, setJoinErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/leagues/public")
      .then(async (r) => {
        if (!r.ok) return setLoadError(leagueErrorMessage("load", r.status));
        const json = (await readJson(r)) as { leagues?: PublicLeague[] } | null;
        if (Array.isArray(json?.leagues)) setLeagues(json.leagues);
        else setLoadError(leagueErrorMessage("load", r.status));
      })
      .catch(() => setLoadError(leagueErrorMessage("load", "network")));
  }, []);

  async function handleJoin(leagueId: string) {
    setJoining(leagueId);
    setJoinErrors((prev) => {
      const next = { ...prev };
      delete next[leagueId];
      return next;
    });
    try {
      const res = await fetch(`/api/leagues/${leagueId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = res.ok ? ((await readJson(res)) as { id?: string } | null) : null;
      if (!json?.id) {
        setJoinErrors((prev) => ({
          ...prev,
          [leagueId]: leagueErrorMessage("join", res.status),
        }));
        return;
      }
      router.push(`/leagues/${json.id}`);
    } catch {
      setJoinErrors((prev) => ({
        ...prev,
        [leagueId]: leagueErrorMessage("join", "network"),
      }));
    } finally {
      setJoining(null);
    }
  }

  return (
    <PublicDirectoryView
      leagues={leagues}
      loadError={loadError}
      joining={joining}
      joinErrors={joinErrors}
      onJoin={handleJoin}
    />
  );
}

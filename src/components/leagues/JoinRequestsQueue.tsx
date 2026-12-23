"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { JoinRequestRow } from "@/lib/leagues/privacy";
import { decideJoinRequest, fetchLeagueRequests } from "@/lib/leagues/requestsClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import { JoinRequestsQueueView } from "./JoinRequestsQueueView";

/** Data and actions for the admin's join request queue; the markup is JoinRequestsQueueView. */
export default function JoinRequestsQueue({ leagueId }: { leagueId: string }) {
  const router = useRouter();
  const [requests, setRequests] = useState<JoinRequestRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [now] = useState(() => new Date());

  useEffect(() => {
    let cancelled = false;
    fetchLeagueRequests(leagueId).then((r) => {
      if (cancelled) return;
      if (r.ok) setRequests(r.requests);
      else setLoadError(leagueErrorMessage("requests", r.status));
    });
    return () => {
      cancelled = true;
    };
  }, [leagueId]);

  async function decide(id: string, decision: "accept" | "decline") {
    setBusyId(id);
    setErrors((e) => ({ ...e, [id]: "" }));
    const r = await decideJoinRequest(leagueId, id, decision);
    setBusyId(null);
    if (!r.ok) {
      // A request that is gone (withdrawn, closed, answered elsewhere) leaves the list; anything else shows its fixed line.
      if (r.status === 404) setRequests((list) => (list ?? []).filter((x) => x.id !== id));
      setErrors((e) => ({ ...e, [id]: leagueErrorMessage("decideRequest", r.status, r.cap, r.code) }));
      return;
    }
    setRequests((list) => (list ?? []).filter((x) => x.id !== id));
    // An accepted player is now a member: the roster and the counts change.
    if (decision === "accept") router.refresh();
  }

  return (
    <JoinRequestsQueueView
      requests={requests}
      loadError={loadError}
      busyId={busyId}
      errors={errors}
      now={now}
      onAccept={(id) => void decide(id, "accept")}
      onDecline={(id) => void decide(id, "decline")}
    />
  );
}

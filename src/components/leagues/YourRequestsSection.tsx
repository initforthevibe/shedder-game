"use client";

import { useEffect, useState } from "react";
import type { MyJoinRequest } from "@/lib/leagues/privacy";
import { fetchMyRequests, withdrawJoinRequest } from "@/lib/leagues/requestsClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import { YourRequestsView } from "./YourRequestsView";

/** Data and actions for "Your requests" on /leagues; the markup is YourRequestsView. */
export default function YourRequestsSection() {
  const [requests, setRequests] = useState<MyJoinRequest[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [now] = useState(() => new Date());

  useEffect(() => {
    let cancelled = false;
    fetchMyRequests().then((r) => {
      if (cancelled) return;
      if (r.ok) setRequests(r.requests);
      else setLoadError(leagueErrorMessage("myRequests", r.status));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function withdraw(id: string) {
    setBusyId(id);
    setErrors((e) => ({ ...e, [id]: "" }));
    const r = await withdrawJoinRequest(id);
    setBusyId(null);
    if (!r.ok) {
      setErrors((e) => ({ ...e, [id]: leagueErrorMessage("withdrawRequest", r.status, r.cap, r.code) }));
      return;
    }
    setRequests((list) => list.filter((x) => x.id !== id));
  }

  return (
    <YourRequestsView
      requests={requests}
      loadError={loadError}
      busyId={busyId}
      errors={errors}
      now={now}
      onWithdraw={(id) => void withdraw(id)}
    />
  );
}

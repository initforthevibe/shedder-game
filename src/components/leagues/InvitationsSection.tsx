"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { InvitationRow } from "@/lib/leagues/invites";
import { answerInvitation, declineAllInvitations, fetchInvitations } from "@/lib/leagues/invitesClient";
import { leagueErrorMessage } from "@/lib/leagues/view";
import { InvitationsView } from "./InvitationsView";

/** Data and actions for the Invitations section of /leagues; the markup is InvitationsView. */
export default function InvitationsSection() {
  const router = useRouter();
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [now] = useState(() => new Date());
  const [listError, setListError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchInvitations().then((r) => {
      if (cancelled) return;
      if (r.ok) setInvitations(r.invitations);
      else setLoadError(leagueErrorMessage("invitations", r.status));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function answer(id: string, kind: "accept" | "decline") {
    setBusyId(id);
    setErrors((e) => ({ ...e, [id]: "" }));
    const r = await answerInvitation(id, kind);
    setBusyId(null);
    if (!r.ok) {
      // A gone invitation leaves the list; anything else shows its fixed line.
      if (r.status === 404) setInvitations((list) => list.filter((i) => i.id !== id));
      setErrors((e) => ({ ...e, [id]: leagueErrorMessage("respond", r.status, r.cap) }));
      return;
    }
    setInvitations((list) => list.filter((i) => i.id !== id));
    if (kind === "accept" && r.leagueId) router.push(`/leagues/${r.leagueId}`);
  }

  async function declineAll() {
    setBusyId("all");
    setListError(null);
    const r = await declineAllInvitations();
    setBusyId(null);
    if (!r.ok) {
      setListError(leagueErrorMessage("declineAll", r.status, r.cap));
      return;
    }
    setInvitations([]);
  }

  return (
    <InvitationsView
      invitations={invitations}
      loadError={loadError}
      busyId={busyId}
      errors={errors}
      now={now}
      listError={listError}
      onDeclineAll={() => void declineAll()}
      onAccept={(id) => void answer(id, "accept")}
      onDecline={(id) => void answer(id, "decline")}
    />
  );
}

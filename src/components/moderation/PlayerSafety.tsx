"use client";

import { useState } from "react";
import { blockAndRemember, unblockAndForget, useBlockedIds } from "@/lib/moderation/blockStore";
import { modNotice } from "@/lib/moderation/client";
import { ReportPanel } from "./ReportPanel";
import { SafetyKeys } from "./SafetyKeys";

/**
 * Report and Block for another player (DEV-592), used in the table's profile popup and on the
 * profile page. The block state comes from the player's own block list (fetched once per session);
 * Report swaps the keys for the report panel in place.
 */
export function PlayerSafety({ playerId, name }: { playerId: string; name: string }) {
  const blocked = useBlockedIds(true).has(playerId);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const outcome = await (blocked ? unblockAndForget(playerId) : blockAndRemember(playerId));
    setNotice(modNotice(outcome));
    setBusy(false);
  }

  if (reporting) return <ReportPanel reportedId={playerId} name={name} onClose={() => setReporting(false)} />;
  return <SafetyKeys name={name} blocked={blocked} busy={busy} notice={notice} onReport={() => setReporting(true)} onToggleBlock={toggle} />;
}

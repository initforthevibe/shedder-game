"use client";

import { useRef, useState } from "react";
import { ReportsListView, type ReportItem } from "./ReportsListView";

/** The moderator's reports tab (DEV-592): Mark handled or Dismiss through the moderator-only route. */
export function ReportsList({ initial }: { initial: ReportItem[] }) {
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latch = useRef(false);

  async function decide(id: string, status: "handled" | "dismissed") {
    if (latch.current) return;
    latch.current = true;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/moderation/reports/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) setItems((all) => all.filter((x) => x.id !== id));
      else setError("Could not save. Try again.");
    } catch {
      setError("Could not save. Try again.");
    }
    setBusyId(null);
    latch.current = false;
  }

  return <ReportsListView items={items} busyId={busyId} error={error} onDecide={decide} />;
}

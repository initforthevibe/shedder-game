"use client";

import { useEffect, useState } from "react";
import { fetchBlocked, modNotice } from "@/lib/moderation/client";
import { unblockAndForget } from "@/lib/moderation/blockStore";
import { BlockedPlayersView, type BlockedState } from "./BlockedPlayersView";

/** The account page's Blocked players section (DEV-592): loads the player's own list, Unblock per row. */
export function BlockedPlayersSection() {
  const [state, setState] = useState<BlockedState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchBlocked(controller.signal).then((res) => {
      if (controller.signal.aborted) return;
      setState(res.kind === "ok" ? { kind: "ok", rows: res.blocked } : { kind: "error" });
    });
    return () => controller.abort();
  }, [attempt]);

  async function unblock(id: string) {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    const outcome = await unblockAndForget(id);
    if (outcome === "ok") {
      setState((s) => (s.kind === "ok" ? { kind: "ok", rows: s.rows.filter((r) => r.id !== id) } : s));
    } else {
      setNotice(modNotice(outcome));
    }
    setBusyId(null);
  }

  return (
    <BlockedPlayersView
      state={state}
      busyId={busyId}
      notice={notice}
      onUnblock={unblock}
      onRetry={() => {
        setState({ kind: "loading" });
        setAttempt((a) => a + 1);
      }}
    />
  );
}

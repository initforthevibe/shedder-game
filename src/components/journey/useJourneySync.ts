"use client";

import { useEffect } from "react";
import { reconcileProgress } from "@/lib/journey/merge";
import { createPushQueue } from "@/lib/journey/powerUpSync";
import { getJourneyProgress, onJourneyProgressChange, setJourneyProgress } from "@/lib/journey/store";
import { pullProgress, pushProgress } from "@/lib/journey/sync";

/** Level Tricks follow permanent progress. Legacy spent balances no longer affect ownership. */
export function useJourneySync(): void {
  useEffect(() => {
    if (!/(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) return;
    let cancelled = false;
    const queued = createPushQueue();
    let unsubscribe: (() => void) | undefined;
    void (async () => {
      const server = await pullProgress();
      if (cancelled || !server) return;
      const { merged, writeLocal, pushServer } = reconcileProgress(getJourneyProgress(), server);
      if (writeLocal) setJourneyProgress(merged);
      if (pushServer) void queued(() => pushProgress(merged));
      unsubscribe = onJourneyProgressChange((progress) => void queued(() => pushProgress(progress)));
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);
}

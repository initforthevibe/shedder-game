"use client";

import { useEffect } from "react";
import { reconcileProgress } from "@/lib/journey/merge";
import { getSpentPowerUps, onSpentChange, setSpentPowerUps } from "@/lib/journey/powerUpStore";
import { createPushQueue, pullSpent, pushSpentToAccount, syncSpentPowerUps } from "@/lib/journey/powerUpSync";
import { getJourneyProgress, onJourneyProgressChange, setJourneyProgress } from "@/lib/journey/store";
import { pullProgress, pushProgress } from "@/lib/journey/sync";

/**
 * Keeps the journey progress on the account when the player is signed in (DEV-595 glue, DEV-594
 * store). On mount it pulls the account's progress once: null means signed out, offline or not
 * available, and then nothing else happens (no writes are ever attempted for a signed-out player).
 * Otherwise the two maps are merged (the higher star wins), the device's copy is rewritten if the
 * account knew more, the account is told if the device knew more, and from then on every change on
 * the device is pushed. Calls never throw; the journey itself works the same without any of this.
 *
 * The spent power-ups (DEV-1165) follow, and only AFTER the progress has landed: the server caps spent
 * at what the STORED progress has earned, so a push that raced ahead of its progress would be cut
 * down. They are pulled once, merged by the larger count per kind (the device never lowers its own)
 * and pushed on every change.
 */
export function useJourneySync(): void {
  useEffect(() => {
    // No auth cookie means signed out: ask nothing (the cookie holds no secret we read, it only says a session exists).
    if (typeof document === "undefined" || !/(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) return;
    let cancelled = false;
    // Progress and spent pushes share one queue, so a spent push never overtakes the progress push it depends on.
    const queued = createPushQueue();
    let unsubscribe: (() => void) | undefined;
    let unsubscribeSpent: (() => void) | undefined;
    void (async () => {
      const server = await pullProgress();
      if (cancelled || !server) return;
      const { merged, writeLocal, pushServer } = reconcileProgress(getJourneyProgress(), server);
      if (writeLocal) setJourneyProgress(merged);
      if (pushServer) await queued(() => pushProgress(merged));
      if (cancelled) return;
      unsubscribe = onJourneyProgressChange((progress) => void queued(() => pushProgress(progress)));

      await syncSpentPowerUps({ pull: pullSpent, push: (spent) => queued(() => pushSpentToAccount(spent)), get: getSpentPowerUps, set: setSpentPowerUps });
      if (cancelled) return;
      unsubscribeSpent = onSpentChange((spent) => void queued(() => pushSpentToAccount(spent)));
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
      unsubscribeSpent?.();
    };
  }, []);
}

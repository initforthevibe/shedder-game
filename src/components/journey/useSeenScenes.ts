"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getJourneyProgress } from "@/lib/journey/store";
import { pullProgress } from "@/lib/journey/sync";
import type { SceneId } from "@/lib/journey/scenes";
import { reconcileScenes } from "@/lib/journey/scenesSeen";
import { getSeenScenes, setSeenScenes } from "@/lib/journey/scenesStore";
import { pullScenes, pushScenes } from "@/lib/journey/scenesSync";

export interface SeenScenes {
  /** False until the first pull from the account has finished (or was skipped: signed out), so a scene never plays on a stale answer. */
  ready: boolean;
  seen: ReadonlySet<string>;
  /** Remember one or more scenes as seen on this device and, when signed in, on the account (one push). */
  markSeen: (ids: SceneId | readonly SceneId[]) => void;
}

/**
 * The scenes already shown (DEV-825): the device's set (`shithead.journey.scenes`) merged with the account's
 * by union on mount, and every later mark pushed. Like `useJourneySync`, a missing auth cookie means signed out:
 * nothing is asked and nothing is sent. Calls never throw; a failed pull just leaves the device's own set.
 *
 * Players who already have progress on their account (a new phone, the prologue never opened here) are treated
 * as having seen the prologue: it is only for a player who has not beaten a level anywhere.
 */
export function useSeenScenes(): SeenScenes {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const [ready, setReady] = useState(false);
  const signedIn = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = (next: ReadonlySet<string>) => {
      if (cancelled) return;
      setSeen(next);
      setReady(true);
    };
    const local = getSeenScenes();
    signedIn.current = typeof document !== "undefined" && /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie);
    if (!signedIn.current) {
      finish(local);
      return () => {
        cancelled = true;
      };
    }
    void (async () => {
      const server = await pullScenes();
      let merged: ReadonlySet<string> = local;
      let pushServer = false;
      if (server) {
        const r = reconcileScenes(local, server);
        merged = r.merged;
        pushServer = r.pushServer;
        if (r.writeLocal) setSeenScenes(merged);
      }
      // Progress on the account means this is not a new player: no prologue.
      if (!merged.has("prologue") && Object.keys(getJourneyProgress()).length === 0) {
        const account = await pullProgress();
        if (account && Object.keys(account).length > 0) {
          merged = setSeenScenes(new Set([...merged, "prologue"]));
          pushServer = true;
        }
      }
      if (pushServer && server) void pushScenes(merged);
      finish(merged);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const markSeen = useCallback((ids: SceneId | readonly SceneId[]) => {
    const list: readonly SceneId[] = typeof ids === "string" ? [ids] : ids;
    if (list.length === 0) return;
    const next = setSeenScenes(new Set([...getSeenScenes(), ...list]));
    setSeen(next);
    if (signedIn.current) void pushScenes(next);
  }, []);

  return { ready, seen, markSeen };
}

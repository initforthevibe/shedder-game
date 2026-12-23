"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import { isChallenge, type Challenge } from "@/lib/journey/tricks";

function read(key: string): Challenge[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(ids) ? ids.filter(isChallenge) : [];
  } catch {
    return [];
  }
}

// JourneySession is keyed by account. Union keeps late responses from erasing a newer unlock.
export function useChallenges(account: string) {
  const key = "shithead.journey.tricks." + account;
  const [earned, setEarned] = useState(() => read(key));
  const [notice, setNotice] = useState<Challenge[]>([]);
  const [offline, setOffline] = useState(false);
  const known = useRef(earned);
  const merge = useCallback(
    (incoming: Challenge[]) => {
      const next = [...new Set([...known.current, ...read(key), ...incoming])];
      known.current = next;
      setEarned(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* in-memory until sync */
      }
    },
    [key],
  );
  const sync = useCallback(async () => {
    if (account === "preview") return;
    try {
      const res = await fetch("/api/journey/tricks", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-journey-account": account },
        body: JSON.stringify(known.current),
        keepalive: true,
      });
      if (!res.ok) throw Error();
      merge((await res.json()).filter(isChallenge));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [account, merge]);
  useEffect(() => {
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [sync]);
  const unlock = useCallback(
    (ids: Challenge[]) => {
      const fresh = ids.filter((k) => !known.current.includes(k));
      if (!fresh.length) return;
      merge(fresh);
      setNotice(fresh);
      void sync();
    },
    [merge, sync],
  );
  useEffect(() => {
    if (!notice.length) return;
    const t = setTimeout(() => setNotice([]), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  return { earned, unlock, notice, offline };
}

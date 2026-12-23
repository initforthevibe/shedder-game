"use client";

import { useEffect, useState } from "react";
import { fetchSuggestions, followRequest, unfollowRequest } from "@/lib/follows/client";
import { followNotice } from "@/lib/follows/notice";
import type { FollowCounts, Suggestion } from "@/lib/follows/types";
import { FriendsSectionView, type SuggestionsState } from "./FriendsSectionView";

/** The account page's Friends section (DEV-580): the server passes the counts, the suggestions load here. */
export function FriendsSection({ counts }: { counts: FollowCounts | null }) {
  const [suggestions, setSuggestions] = useState<SuggestionsState>({ kind: "loading" });
  const [followed, setFollowed] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchSuggestions(controller.signal).then((res) => {
      if (controller.signal.aborted) return;
      setSuggestions(res.kind === "ok" ? { kind: "ok", suggestions: res.suggestions } : { kind: "error" });
    });
    return () => controller.abort();
  }, []);

  const toggle = async (s: Suggestion) => {
    if (busy.has(s.id)) return;
    const next = !followed.has(s.id);
    setBusy((b) => new Set(b).add(s.id));
    setNotice(null);
    const outcome = await (next ? followRequest(s.id) : unfollowRequest(s.id));
    if (outcome === "ok") {
      setFollowed((f) => {
        const n = new Set(f);
        if (next) n.add(s.id);
        else n.delete(s.id);
        return n;
      });
    } else {
      setNotice(followNotice(outcome));
    }
    setBusy((b) => {
      const n = new Set(b);
      n.delete(s.id);
      return n;
    });
  };

  return (
    <FriendsSectionView counts={counts} suggestions={suggestions} followed={followed} busyIds={busy} notice={notice} onToggle={toggle} />
  );
}

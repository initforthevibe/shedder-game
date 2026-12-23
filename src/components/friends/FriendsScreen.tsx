"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchFriendsPage, followRequest, unfollowRequest } from "@/lib/follows/client";
import type { FriendsTab } from "@/lib/follows/rules";
import type { FriendRow } from "@/lib/follows/types";
import { followNotice } from "@/lib/follows/notice";
import { FriendsView, type ListState } from "./FriendsView";

const LOADING: ListState = { kind: "loading" };

/** The Friends screen (DEV-580): loads each tab the first time it is opened and runs follow-backs. */
export function FriendsScreen({ initialTab = "following" }: { initialTab?: FriendsTab }) {
  const [tab, setTab] = useState<FriendsTab>(initialTab);
  const [lists, setLists] = useState<Record<FriendsTab, ListState>>({ following: LOADING, followers: LOADING });
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const started = useRef<Set<FriendsTab>>(new Set());

  const fetchInto = useCallback((t: FriendsTab) => {
    fetchFriendsPage(t, null).then((res) => {
      setLists((l) => ({
        ...l,
        [t]: res.kind === "ok" ? { kind: "ok", rows: res.page.rows, next: res.page.next, loadingMore: false, moreError: false } : { kind: "error" },
      }));
    });
  }, []);

  // Each tab loads the first time it is shown (its state starts as "loading").
  useEffect(() => {
    if (started.current.has(tab)) return;
    started.current.add(tab);
    fetchInto(tab);
  }, [tab, fetchInto]);

  const retry = (t: FriendsTab) => {
    setLists((l) => ({ ...l, [t]: LOADING }));
    fetchInto(t);
  };

  const loadMore = (t: FriendsTab) => {
    const cur = lists[t];
    if (cur.kind !== "ok" || !cur.next || cur.loadingMore) return;
    setLists((l) => ({ ...l, [t]: { ...cur, loadingMore: true, moreError: false } }));
    fetchFriendsPage(t, cur.next).then((res) => {
      setLists((l) => {
        const now = l[t];
        if (now.kind !== "ok") return l;
        if (res.kind !== "ok") return { ...l, [t]: { ...now, loadingMore: false, moreError: true } };
        const seen = new Set(now.rows.map((r) => r.id));
        const rows = [...now.rows, ...res.page.rows.filter((r) => !seen.has(r.id))];
        return { ...l, [t]: { kind: "ok", rows, next: res.page.next, loadingMore: false, moreError: false } };
      });
    });
  };

  const setFollowing = (id: string, value: boolean) =>
    setLists((l) => {
      const patch = (s: ListState): ListState =>
        s.kind === "ok" ? { ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, iFollow: value } : r)) } : s;
      return { following: patch(l.following), followers: patch(l.followers) };
    });

  const toggle = async (row: FriendRow) => {
    if (busy.has(row.id)) return;
    const next = !row.iFollow;
    setBusy((b) => new Set(b).add(row.id));
    setNotice(null);
    setFollowing(row.id, next);
    const outcome = await (next ? followRequest(row.id) : unfollowRequest(row.id));
    if (outcome !== "ok") {
      setFollowing(row.id, !next);
      setNotice(followNotice(outcome));
    } else if (tab === "followers") {
      // The Following tab changed too: reload it next time it is opened.
      started.current.delete("following");
      setLists((l) => ({ ...l, following: LOADING }));
    }
    setBusy((b) => {
      const n = new Set(b);
      n.delete(row.id);
      return n;
    });
  };

  return (
    <FriendsView
      tab={tab}
      onTab={setTab}
      lists={lists}
      busyIds={busy}
      notice={notice}
      onToggle={toggle}
      onRetry={retry}
      onLoadMore={loadMore}
    />
  );
}

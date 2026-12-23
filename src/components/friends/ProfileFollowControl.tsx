"use client";

import { useState } from "react";
import { followRequest, unfollowRequest } from "@/lib/follows/client";
import { followNotice } from "@/lib/follows/notice";
import type { PlayerProfileData } from "@/lib/follows/types";
import { PlayerSafety } from "@/components/moderation/PlayerSafety";
import { PlayerProfileView } from "./PlayerProfileView";

/** `/players/[id]` (DEV-580): the profile plus the Follow toggle. The follower count moves with it. */
export function ProfileFollowControl({ data }: { data: PlayerProfileData }) {
  const [following, setFollowing] = useState(data.iFollow);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const followers = data.counts.followers + (following === data.iFollow ? 0 : following ? 1 : -1);

  const toggle = async () => {
    if (busy) return;
    const next = !following;
    setBusy(true);
    setNotice(null);
    setFollowing(next);
    const outcome = await (next ? followRequest(data.id) : unfollowRequest(data.id));
    if (outcome !== "ok") {
      setFollowing(!next);
      setNotice(followNotice(outcome));
    }
    setBusy(false);
  };

  return (
    <PlayerProfileView
      data={data}
      following={following}
      followers={followers}
      busy={busy}
      notice={notice}
      onToggle={toggle}
      safety={<PlayerSafety playerId={data.id} name={data.name} />}
    />
  );
}

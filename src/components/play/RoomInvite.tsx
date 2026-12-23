"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { avatarUrl } from "@/lib/avatars";
import { track } from "@/lib/analytics/track";
import { roomJoinErrorMessage } from "@/lib/game/roomInvite";

export interface RoomInviteProps {
  roomId: string;
  state: "joinable" | "full" | "started";
  hostName: string | null;
  hostAvatar: string | null;
  seatCount: number;
  maxPlayers: number;
}

/**
 * What a signed-in player who is not seated sees on a shared /room/<id> link. Opening the
 * page never seats anyone; only the "Join table" tap does (POST), after which the server
 * page re-renders as the lobby.
 */
export function RoomInvite({ roomId, state, hostName, hostAvatar, seatCount, maxPlayers }: RoomInviteProps) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state === "started") {
    return (
      <AuthCard title="Too late" lede="This game has already started.">
        <PillButton href="/play" className="w-full">
          Back to play
        </PillButton>
      </AuthCard>
    );
  }

  const name = hostName?.trim() || "A friend";

  async function handleJoin() {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/join`, { method: "POST" });
      if (res.ok) {
        track("room_joined", { via: "link" });
        // Seated: the server page now renders the lobby. Keep the button busy until it does.
        router.refresh();
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { error?: unknown };
      // Signed out, gone, full or started: the server page knows which screen to show.
      if (res.status === 401 || res.status === 404 || res.status === 409) router.refresh();
      setError(roomJoinErrorMessage(json.error));
    } catch {
      setError(roomJoinErrorMessage("join_failed"));
    }
    setJoining(false);
  }

  return (
    <AuthCard title={`${name}'s table`} lede="You're invited to a game of Shithead.">
      <div className="flex items-center gap-4">
        <HostAvatar avatar={hostAvatar} name={name} />
        <div className="min-w-0">
          <p className="break-words font-ft-display text-[22px] leading-tight">{name}</p>
          <p className="font-ft-body text-[16px] font-bold uppercase tracking-[0.06em] text-ft-ink/60">
            {seatCount}/{maxPlayers} seated
          </p>
        </div>
      </div>

      {state === "joinable" ? (
        <div className="mt-6">
          <PillButton size="lg" className="w-full" disabled={joining} onClick={handleJoin}>
            {joining ? "Taking your seat..." : "Join table"}
          </PillButton>
          {error && (
            <p role="alert" className="mt-3 font-ft-body text-[16px] font-bold text-ft-red">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-6">
          <p className="font-ft-body text-[18px] font-bold">This table is full.</p>
          <PillButton href="/play" variant="secondary" className="mt-4 w-full">
            Back to play
          </PillButton>
        </div>
      )}
    </AuthCard>
  );
}

/** The host's picture; a legacy symbol (or nothing) falls back to a plain ring with text. */
function HostAvatar({ avatar, name }: { avatar: string | null; name: string }) {
  const src = avatar ? avatarUrl(avatar) : null;
  if (src) return <AvatarRing src={src} alt={`${name}'s avatar`} size={72} />;
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-[72px] w-[72px] flex-none items-center justify-center rounded-full border-[3px] border-ft-ink bg-ft-gold font-ft-display text-[32px] shadow-[3px_3px_0_#1a1340]"
    >
      {avatar ? avatar.slice(0, 2) : name.charAt(0).toUpperCase()}
    </span>
  );
}

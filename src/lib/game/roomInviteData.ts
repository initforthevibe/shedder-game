import type { SupabaseClient } from "@supabase/supabase-js";
import { shownAvatar } from "@/lib/avatars";

/** Everything the invite screen may know about a room the viewer is not seated in. */
export interface RoomInviteSummary {
  status: string;
  seatCount: number;
  hostName: string | null;
  hostAvatar: string | null;
}

/**
 * Reads the invite summary with the SERVICE client (RLS hides the room from non-members).
 * Call only after confirming the viewer is signed in. Selects only the room status, the
 * host's public profile and a head-only seat count: never the room code, other players'
 * ids, the ruleset or any game state. Null when the room does not exist (or the read fails).
 */
export async function loadRoomInvite(db: SupabaseClient, roomId: string): Promise<RoomInviteSummary | null> {
  const { data: room, error: roomErr } = await db
    .from("rooms")
    .select("status, host_id")
    .eq("id", roomId)
    .maybeSingle();
  if (roomErr || !room) return null;

  const [{ count, error: countErr }, { data: host }] = await Promise.all([
    db.from("room_players").select("profile_id", { count: "exact", head: true }).eq("room_id", roomId),
    room.host_id
      ? db.from("profiles").select("display_name, avatar, avatar_upload_status, avatar_upload_token").eq("id", room.host_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (countErr || count === null) return null;

  return {
    status: room.status,
    seatCount: count,
    hostName: host?.display_name ?? null,
    hostAvatar: host && room.host_id ? shownAvatar({ id: room.host_id, ...host }) : null,
  };
}

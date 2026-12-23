import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { withNext } from "@/lib/auth/nextPath";
import Lobby from "@/components/play/Lobby";
import { RoomInvite } from "@/components/play/RoomInvite";
import { RoomNotFound } from "@/components/play/RoomNotFound";
import { lastShithead, shownAvatar } from "@/lib/avatars";
import { MAX_PLAYERS } from "@/lib/game/config";
import { isRoomId, roomInviteState } from "@/lib/game/roomInvite";
import { loadRoomInvite } from "@/lib/game/roomInviteData";
import { loadSeries } from "@/lib/game/seriesData";
import { loadRoomLeagueRail } from "@/lib/rail/roomLeagueData";

interface RoomPageProps {
  params: Promise<{ id: string }>;
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { id } = await params;

  // Auth check
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(withNext("/join", `/room/${id}`));

  // Fetch room via RLS-scoped client (room_players policies limit access to members)
  const { data: room } = await supabase
    .from("rooms")
    .select("id, code, status, host_id, ruleset, series_started_at, league_id, rail_enabled")
    .eq("id", id)
    .single();

  // Fetch room_players
  const { data: rawPlayers } = room
    ? await supabase
        .from("room_players")
        .select("profile_id, seat")
        .eq("room_id", id)
    : { data: null };

  // RLS only shows the room and its players to members, so an empty result means the
  // viewer is not seated (or the room does not exist). Decide what they see from a
  // minimal service-client read; nothing here seats anyone (GET must stay side-effect free).
  if (!room || !rawPlayers || rawPlayers.length === 0) {
    if (!isRoomId(id)) return <RoomNotFound />;
    const serviceDb = createServiceClient();
    // A member whose RLS read failed (transient error) must never get the invite screen.
    // Check the viewer's own seat with the service client (still after the auth check);
    // if they are seated, or the check itself fails, show the not-found state as before.
    const { data: ownSeat, error: ownSeatError } = await serviceDb
      .from("room_players")
      .select("seat")
      .eq("room_id", id)
      .eq("profile_id", user.id)
      .maybeSingle();
    if (ownSeat || ownSeatError) return <RoomNotFound />;

    const invite = await loadRoomInvite(serviceDb, id);
    const state = roomInviteState({ room: invite, maxPlayers: MAX_PLAYERS });
    if (!invite || state === "not_found") return <RoomNotFound />;
    return (
      <RoomInvite
        roomId={id}
        state={state}
        hostName={state === "started" ? null : invite.hostName}
        hostAvatar={state === "started" ? null : invite.hostAvatar}
        seatCount={state === "started" ? 0 : invite.seatCount}
        maxPlayers={MAX_PLAYERS}
      />
    );
  }

  // Fetch profiles for all seated players — profiles are readable by any authenticated user.
  const profileIds = rawPlayers.map((p) => p.profile_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar, avatar_upload_status, avatar_upload_token")
    .in("id", profileIds);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, { display_name: p.display_name, avatar: shownAvatar(p) }])
  );

  const players = rawPlayers.map((p) => ({
    profile_id: p.profile_id,
    seat: p.seat,
    display_name: profileMap.get(p.profile_id)?.display_name ?? null,
    avatar: profileMap.get(p.profile_id)?.avatar ?? null,
  }));

  // Games are not client-readable per spec, so everything below uses the SERVICE client.
  // The membership check above has already passed.
  const serviceDb = createServiceClient();

  // Who lost the room's previous round wears the mascot at the table. Display only:
  // derived from the latest finished game's finish order (same filter and ordering as the
  // "previous finished game" lookup in /api/rooms/[id]/start), never stored. Selecting only
  // the JSON path keeps the whole game state out of the response. If the lookup fails the
  // page still renders, just without a mascot holder.
  let initialHolderId: string | null = null;
  const { data: prevGame, error: prevGameError } = await serviceDb
    .from("games")
    .select("finishedOrder:state->finishedOrder")
    .eq("room_id", id)
    .eq("status", "finished")
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (prevGameError) {
    console.warn("room page: could not read previous finished game", prevGameError.message);
  } else {
    initialHolderId = lastShithead(prevGame?.finishedOrder);
  }

  // SHIT series (DEV-541): letters derived from the room's results since the series started.
  const seriesOn = !!room.series_started_at;
  const series = seriesOn ? await loadSeries(serviceDb, id, room.series_started_at) : null;

  // League rail copy (who may watch this table): the league's level, whether outsider watching is
  // confirmed and whether a non-member is seated. Service client, after the membership check above;
  // the answer goes only to seated players.
  const league = room.league_id
    ? await loadRoomLeagueRail(serviceDb, room.league_id, room.rail_enabled !== false, profileIds)
    : null;

  // If room is playing, look up the active game id.
  let initialGameId: string | null = null;
  if (room.status === "playing") {
    const { data: game } = await serviceDb
      .from("games")
      .select("id")
      .eq("room_id", id)
      .eq("status", "playing")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    initialGameId = game?.id ?? null;
  }

  return (
    <Lobby
      room={{
        id: room.id,
        code: room.code,
        status: room.status as "lobby" | "playing",
        host_id: room.host_id ?? "", // null only for a room whose host deleted their account (no one is seated there)
        ruleset: room.ruleset,
      }}
      players={players}
      currentUserId={user.id}
      initialGameId={initialGameId}
      initialHolderId={initialHolderId}
      seriesOn={seriesOn}
      series={series}
      league={league}
    />
  );
}

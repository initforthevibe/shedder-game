import { NextResponse } from "next/server";
import { prepareTable } from "@/lib/game/privateTricks";
import { MAX_PLAYERS, TOO_MANY_PLAYERS_MESSAGE, oneDeck } from "@/lib/game/config";
import { loadSeries } from "@/lib/game/seriesData";
import { seriesStartForDeal } from "@/lib/game/series";
import { buildRailMessages } from "@/lib/game/railViews";
import { requireUser, jsonError, broadcastMany, createServiceClient } from "@/lib/game/api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id: roomId } = await params;
  const db = createServiceClient();

  // Fetch room
  const { data: room, error: roomErr } = await db
    .from("rooms")
    .select("id, host_id, status, ruleset, series_started_at, league_id, rail_enabled")
    .eq("id", roomId)
    .single();

  if (roomErr || !room) return jsonError(404, "room not found");
  if (room.host_id !== user.id) return jsonError(403, "only the host can start");
  if (room.status !== "lobby") return jsonError(409, "room is not in lobby");

  // SHIT series (DEV-541): a finished series (somebody spelled SHIT) starts again from this deal.
  const seriesStartedAt: string | null = room.series_started_at ?? null;
  const series = seriesStartedAt ? await loadSeries(db, roomId, seriesStartedAt) : null;
  const nextSeriesStart = seriesStartForDeal(seriesStartedAt, series?.over ?? false, new Date());
  const restartsSeries = nextSeriesStart !== seriesStartedAt;

  // Claim the room before reading the players. From here a join is refused by the database
  // (migration 0014, trigger room_players_lobby_only), and every join that committed earlier is
  // seen by the read below, so nobody can be seated after the game's player list is fixed.
  const { data: claimed, error: claimErr } = await db
    .from("rooms")
    .update({ status: "playing", ...(restartsSeries ? { series_started_at: nextSeriesStart } : {}) })
    .eq("id", roomId)
    .eq("status", "lobby")
    .select("id, ruleset");
  if (claimErr) {
    console.error("room claim error", claimErr);
    return jsonError(500, "failed to update room status");
  }
  if (!claimed || claimed.length === 0) return jsonError(409, "room is not in lobby");

  // Any failure before the game row exists puts the room back, so the host can try again.
  const release = async () => {
    const { error } = await db.from("rooms").update({ status: "lobby", ...(restartsSeries ? { series_started_at: seriesStartedAt } : {}) }).eq("id", roomId).eq("status", "playing");
    if (error) console.error("room release error", error);
  };

  // Fetch players ordered by seat
  const { data: players, error: playersErr } = await db
    .from("room_players")
    .select("profile_id, seat")
    .eq("room_id", roomId)
    .order("seat", { ascending: true });

  if (playersErr || !players) {
    await release();
    return jsonError(500, "failed to fetch players");
  }
  if (players.length < 2) {
    await release();
    return jsonError(409, "need at least 2 players to start");
  }
  // Rooms made before the four-player cap may hold more; refuse before any write.
  if (players.length > MAX_PLAYERS) {
    await release();
    return jsonError(409, TOO_MANY_PLAYERS_MESSAGE);
  }

  // Reassign seats compactly 0..n-1 (handles any gaps from disconnects)
  for (let i = 0; i < players.length; i++) {
    if (players[i].seat !== i) {
      const { error: seatErr } = await db
        .from("room_players")
        .update({ seat: i })
        .eq("room_id", roomId)
        .eq("profile_id", players[i].profile_id);
      if (seatErr) {
        console.error("seat reassign error", seatErr);
        await release();
        return jsonError(500, "failed to reassign seats");
      }
    }
  }

  const playerIds = players.map((p) => p.profile_id);
  // The ruleset of the claim itself: the lobby's rules can only change while the room is in the
  // lobby (PATCH /api/rooms/[id]), so after the claim this is final.
  const config = oneDeck(claimed[0].ruleset);
  const seed = crypto.randomUUID();

  // Look up prior finished game for stupid-tax (losersTax rule)
  // Source: the most recent finished games row for this room — its persisted
  // state.finishedOrder is winner-first, shithead-last once the game ends.
  // game_results would also work but requires a join; the games row is simpler.
  let tax: { winnerId: string; shitheadId: string } | undefined;
  if (config?.prison?.losersTax) {
    const { data: prevGame } = await db
      .from("games")
      .select("state")
      .eq("room_id", roomId)
      .eq("status", "finished")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const prevOrder: string[] | undefined = prevGame?.state?.finishedOrder;
    if (prevOrder && prevOrder.length >= 2) {
      tax = { winnerId: prevOrder[0], shitheadId: prevOrder[prevOrder.length - 1] };
    }
  }

  // Create game state — may throw on invalid player count
  let state;
  try {
    const now = Date.now();
    const rules = room.league_id ? { ...config, tableTricks: false } : config;
    state = prepareTable({ seed, playerIds, config: rules, now, tax }, now);
  } catch (err) {
    await release();
    return jsonError(409, err instanceof Error ? err.message : "failed to create game");
  }

  // Insert game row
  const { data: game, error: gameErr } = await db
    .from("games")
    .insert({
      room_id: roomId,
      seed,
      ruleset: config,
      state,
      version: state.version,
      actions: [],
    })
    .select("id")
    .single();

  if (gameErr || !game) {
    console.error("game insert error", gameErr);
    await release();
    return jsonError(500, "failed to create game record");
  }

  // The room already says "playing" (claimed above, before the players were read).

  // Broadcast game start. For a league room with the rail on, the first spectator view goes in the
  // same call (the rail client learns of a new game id from it, spec 2.4).
  await broadcastMany([
    { topic: `room:${roomId}`, event: "update", payload: { gameId: game.id, version: state.version, events: [] } },
    ...buildRailMessages(roomId, game.id, state, [], Date.now(), room),
  ]);

  return NextResponse.json({ gameId: game.id });
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { EMPTY_SERIES, seriesSnapshot, type SeriesResultRow, type SeriesSnapshot } from "./series";

/**
 * The series state of a room: the results of the room's games that finished at or after the
 * series start, folded into letters. Null `startedAt` (no series) gives the empty snapshot.
 * Service client: `games` is not client-readable. A failed read returns null, so callers choose
 * (the page renders without letters, the start route deals without restarting a finished series).
 */
export async function loadSeries(
  db: SupabaseClient,
  roomId: string,
  startedAt: string | null,
): Promise<SeriesSnapshot | null> {
  if (!startedAt) return EMPTY_SERIES;
  const { data, error } = await db
    .from("game_results")
    .select("profile_id, was_shithead, games!inner(room_id)")
    .eq("games.room_id", roomId)
    .eq("was_shithead", true)
    .gte("finished_at", startedAt);
  if (error || !data) {
    console.warn("series: could not read results", error?.message);
    return null;
  }
  return seriesSnapshot(data as unknown as SeriesResultRow[]);
}

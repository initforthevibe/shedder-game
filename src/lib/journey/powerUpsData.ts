import type { SupabaseClient } from "@supabase/supabase-js";
import { capSpent, earnedPowerUps, mergeSpent, parseSpent, type PowerUpCounts } from "./powerUps";
import { loadJourneyProgress } from "./progressData";

/**
 * Database side of the spent power-ups sync (DEV-1165). `db` is ALWAYS the service client and
 * `userId` the session user, checked by the caller: `journey_power_ups_spent` is server-only (RLS on,
 * no policies, no browser grants, migration 0045) and a player only reaches their own row. Logs only
 * a fixed string and an error code.
 */

interface Row {
  blockers: unknown;
  draws: unknown;
  start_jokers: unknown;
}

/** The player's spent counts (zeros when there is no row), or null when the query failed. */
export async function loadSpent(db: SupabaseClient, userId: string): Promise<PowerUpCounts | null> {
  const res = await db.from("journey_power_ups_spent").select("blockers, draws, start_jokers").eq("profile_id", userId).limit(1);
  if (res.error) {
    console.error("journey: power-ups load failed", { code: res.error.code });
    return null;
  }
  const row = ((res.data ?? []) as Row[])[0];
  if (!row) return parseSpent(null);
  return parseSpent({ blockers: row.blockers, draws: row.draws, startJokers: row.start_jokers });
}

/** Writes the player's row. */
export async function saveSpent(db: SupabaseClient, userId: string, spent: PowerUpCounts, now: Date = new Date()): Promise<boolean> {
  const res = await db.from("journey_power_ups_spent").upsert(
    { profile_id: userId, blockers: spent.blockers, draws: spent.draws, start_jokers: spent.startJokers, updated_at: now.toISOString() },
    { onConflict: "profile_id" },
  );
  if (res.error) {
    console.error("journey: power-ups save failed", { code: res.error.code });
    return false;
  }
  return true;
}

/**
 * Merge a push into the account: the larger count per kind, capped at what the STORED progress has
 * earned. Null when anything could not be read or written; in particular the progress must load, so
 * nothing is ever capped against an empty progress. Otherwise the counts now stored.
 */
export async function pushSpent(db: SupabaseClient, userId: string, sent: PowerUpCounts, now: Date = new Date()): Promise<PowerUpCounts | null> {
  const progress = await loadJourneyProgress(db, userId);
  if (!progress) return null;
  const stored = await loadSpent(db, userId);
  if (!stored) return null;
  const next = capSpent(mergeSpent(stored, sent), earnedPowerUps(progress));
  if (!(await saveSpent(db, userId, next, now))) return null;
  return next;
}

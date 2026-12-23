import type { SupabaseClient } from "@supabase/supabase-js";
import { LEVEL_COUNT } from "./levels";
import type { JourneyProgress } from "./progress";
import { applyPush, starsOf, type Accepted, type StoredProgress } from "./serverRules";

/**
 * Database side of the journey sync (DEV-595). `db` is ALWAYS the service client, and `userId` the
 * id of the session user, checked by the caller: `journey_progress` is server-only (RLS on, no
 * policies, no browser grants, migration 0033), and a player only ever reads or writes their own rows.
 */

export interface StoredRows {
  stored: StoredProgress;
  /** First time each level was beaten, ISO. */
  firstWonAt: Record<number, string>;
  /** Last time each level's star went up, ISO. */
  updatedAt: Record<number, string>;
}

interface Row {
  level: number;
  star: number;
  updated_at: string;
  first_won_at: string;
}

/** The player's rows, or null when the query failed. */
export async function loadStoredRows(db: SupabaseClient, userId: string): Promise<StoredRows | null> {
  const res = await db
    .from("journey_progress")
    .select("level, star, updated_at, first_won_at")
    .eq("profile_id", userId)
    .limit(LEVEL_COUNT);
  if (res.error) {
    console.error("journey: progress load failed", { code: res.error.code });
    return null;
  }
  const stored: StoredProgress = {};
  const firstWonAt: Record<number, string> = {};
  const updatedAt: Record<number, string> = {};
  for (const row of (res.data ?? []) as Row[]) {
    if (!Number.isInteger(row.level) || row.level < 1 || row.level > LEVEL_COUNT) continue;
    if (row.star !== 0 && row.star !== 1 && row.star !== 2 && row.star !== 3) continue;
    const at = Date.parse(row.updated_at);
    stored[row.level] = { star: row.star, updatedAt: Number.isFinite(at) ? at : 0 };
    firstWonAt[row.level] = row.first_won_at;
    updatedAt[row.level] = row.updated_at;
  }
  return { stored, firstWonAt, updatedAt };
}

/** The player's best star per level; null when the query failed. */
export async function loadJourneyProgress(db: SupabaseClient, userId: string): Promise<JourneyProgress | null> {
  const rows = await loadStoredRows(db, userId);
  return rows ? starsOf(rows.stored) : null;
}

/** The rows that changed, upserted. The database trigger never lets a star go down. */
export async function saveAccepted(db: SupabaseClient, userId: string, accepted: readonly Accepted[], now: Date): Promise<boolean> {
  if (accepted.length === 0) return true;
  const stamp = now.toISOString();
  const { error } = await db.from("journey_progress").upsert(
    accepted.map((a) => ({ profile_id: userId, level: a.level, star: a.star, updated_at: stamp, first_won_at: stamp })),
    { onConflict: "profile_id,level" },
  );
  if (error) {
    console.error("journey: progress save failed", { code: error.code });
    return false;
  }
  return true;
}

/** Load, apply the sanity rules, write what passed. Null when the database failed; else the account's progress afterwards. */
export async function pushJourneyProgress(
  db: SupabaseClient,
  userId: string,
  pushed: Record<number, number>,
  now: Date = new Date(),
): Promise<JourneyProgress | null> {
  const rows = await loadStoredRows(db, userId);
  if (!rows) return null;
  const { accepted, merged } = applyPush(rows.stored, pushed, now.getTime());
  if (!(await saveAccepted(db, userId, accepted, now))) return null;
  return merged;
}

/** The wire form of a progress map: `{ "1": 2 }`. */
export function toWire(progress: JourneyProgress): Record<string, number> {
  const out: Record<string, number> = {};
  for (let level = 1; level <= LEVEL_COUNT; level++) if (progress[level]) out[String(level)] = progress[level];
  return out;
}

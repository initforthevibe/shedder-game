import type { SupabaseClient } from "@supabase/supabase-js";
import { isSceneId, SCENE_IDS, type SceneId } from "./scenes";

/**
 * Database side of the seen-scenes sync (DEV-825). `db` is ALWAYS the service client and `userId` the
 * session user, checked by the caller: `journey_scenes_seen` is server-only (RLS on, no policies, no
 * browser grants, migration 0040) and a player only reaches their own rows. Logs only a fixed string
 * and an error code.
 */

/** The player's seen scene ids (known ids only, story order), or null when the query failed. */
export async function loadSeenScenes(db: SupabaseClient, userId: string): Promise<SceneId[] | null> {
  const res = await db.from("journey_scenes_seen").select("scene_id").eq("profile_id", userId).limit(256);
  if (res.error) {
    console.error("journey: scenes load failed", { code: res.error.code });
    return null;
  }
  const have = new Set<string>();
  for (const row of (res.data ?? []) as { scene_id: unknown }[]) if (isSceneId(row.scene_id)) have.add(row.scene_id);
  return SCENE_IDS.filter((id) => have.has(id));
}

/** Records the scenes as seen. Already stored ids are left as they are (the first time stays). */
export async function saveSeenScenes(db: SupabaseClient, userId: string, ids: readonly SceneId[]): Promise<boolean> {
  if (ids.length === 0) return true;
  const res = await db.from("journey_scenes_seen").upsert(
    ids.map((scene_id) => ({ profile_id: userId, scene_id })),
    { onConflict: "profile_id,scene_id", ignoreDuplicates: true },
  );
  if (res.error) {
    console.error("journey: scenes save failed", { code: res.error.code });
    return false;
  }
  return true;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SKIN, type TableSkinId } from "./skins";

/** The stored pick (raw), null when none, undefined when the read failed. Service client only. */
export async function loadStoredSkin(db: SupabaseClient, userId: string): Promise<string | null | undefined> {
  const { data, error } = await db.from("table_skins").select("skin").eq("profile_id", userId).maybeSingle();
  if (error) {
    console.error("table skin: load failed", { code: error.code });
    return undefined;
  }
  return (data?.skin as string | undefined) ?? null;
}

/** Saves the pick; the default felt removes the row. Service client only, after the unlock check. */
export async function saveTableSkin(db: SupabaseClient, userId: string, skin: TableSkinId): Promise<boolean> {
  const { error } =
    skin === DEFAULT_SKIN
      ? await db.from("table_skins").delete().eq("profile_id", userId)
      : await db.from("table_skins").upsert({ profile_id: userId, skin, updated_at: new Date().toISOString() }, { onConflict: "profile_id" });
  if (error) {
    console.error("table skin: save failed", { code: error.code });
    return false;
  }
  return true;
}

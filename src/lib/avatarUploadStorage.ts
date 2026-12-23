import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET_APPROVED, BUCKET_PENDING, uploadPath } from "@/lib/avatarUpload";

/**
 * Remove every file of a player from both buckets (their folder is <profile id>/). Returns false
 * when a bucket could not be listed or cleaned, so a caller that must not leave files behind
 * (account deletion) can fail closed. Safe to repeat.
 */
export async function removeAllUploadFiles(db: SupabaseClient, profileId: string): Promise<boolean> {
  let ok = true;
  for (const bucket of [BUCKET_PENDING, BUCKET_APPROVED]) {
    const { data, error } = await db.storage.from(bucket).list(profileId, { limit: 100 });
    if (error) {
      console.error("avatar upload: list failed", { bucket });
      ok = false;
      continue;
    }
    const paths = (data ?? []).map((f) => `${profileId}/${f.name}`);
    if (paths.length === 0) continue;
    const { error: rmError } = await db.storage.from(bucket).remove(paths);
    if (rmError) {
      console.error("avatar upload: remove failed", { bucket });
      ok = false;
    }
  }
  return ok;
}

/** Remove one file (by token) from both buckets. Best effort; returns false on any failure. */
export async function removeUploadFile(db: SupabaseClient, profileId: string, token: string): Promise<boolean> {
  const path = uploadPath(profileId, token);
  let ok = true;
  for (const bucket of [BUCKET_PENDING, BUCKET_APPROVED]) {
    const { error } = await db.storage.from(bucket).remove([path]);
    if (error) {
      console.error("avatar upload: remove failed", { bucket });
      ok = false;
    }
  }
  return ok;
}

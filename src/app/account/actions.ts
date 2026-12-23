"use server";

import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { avatarWrite, loadOwnedCharacters, mayStoreAvatar } from "@/lib/avatarUnlock";
import { nameProblemCode } from "@/lib/auth/name";

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const display_name = String(formData.get("display_name") ?? "").trim();
  // No radio selected (a player whose stored value is still a legacy symbol): leave avatar alone.
  const rawAvatar = formData.get("avatar");
  const avatar = rawAvatar === null ? null : String(rawAvatar).trim();

  const nameCode = nameProblemCode(display_name);
  if (nameCode) {
    redirect(`/account?error=${nameCode}`);
  }
  const kind = avatar === null ? "free" : avatarWrite(avatar);
  if (kind === "invalid") {
    redirect("/account?error=invalid_avatar");
  }

  // A locked character (DEV-595) needs the unlock, checked here with the service client, and is
  // then written with it too: migration 0034 refuses a browser session that writes one.
  let writer: SupabaseClient = supabase;
  if (kind === "locked" && avatar !== null) {
    const db = createServiceClient();
    const owned = await loadOwnedCharacters(db, user.id);
    if (!owned) redirect("/account?error=save_failed");
    if (!mayStoreAvatar(avatar, owned)) redirect("/account?error=avatar_locked");
    writer = db;
  }

  const { error } = await writer
    .from("profiles")
    .update(avatar === null ? { display_name } : { display_name, avatar })
    .eq("id", user.id);

  if (error) {
    // 23514 = check violation: this code is live but migration 0008 has not run yet.
    if (error.code === "23514") redirect("/account?error=avatars_not_live");
    // Keep the real error server-side; the URL only carries a fixed code.
    console.error("updateProfile failed", error);
    redirect("/account?error=save_failed");
  }
  redirect("/account?saved=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

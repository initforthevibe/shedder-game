"use server";

import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { avatarWrite, loadOwnedCharacters, mayStoreAvatar } from "@/lib/avatarUnlock";
import { safeNextPath, withNext } from "@/lib/auth/nextPath";
import { markWelcomed } from "@/lib/auth/onboarding";
import { finishDestination } from "@/lib/auth/welcomeDestination";
import type { WelcomeErrorCode } from "@/lib/auth/welcomeErrors";

function stepUrl(step: "you" | "league" | "done", next: string, error?: WelcomeErrorCode): string {
  const params = new URLSearchParams({ step });
  if (error) params.set("error", error);
  return withNext(`/welcome?${params.toString()}`, next);
}

/** Step 3: save the chosen character, then on to the league step. */
export async function saveAvatar(formData: FormData) {
  // The hidden field is untrusted input: validate it again here.
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const avatar = String(formData.get("avatar") ?? "").trim();
  const kind = avatarWrite(avatar);
  if (kind === "invalid") {
    redirect(stepUrl("you", next, "invalid_avatar"));
  }

  // A locked character (DEV-595) needs the unlock and is written with the service client (migration 0034).
  let writer: SupabaseClient = supabase;
  if (kind === "locked") {
    const db = createServiceClient();
    const owned = await loadOwnedCharacters(db, user.id);
    if (!owned) redirect(stepUrl("you", next, "save_failed"));
    if (!mayStoreAvatar(avatar, owned)) redirect(stepUrl("you", next, "avatar_locked"));
    writer = db;
  }

  const { error } = await writer.from("profiles").update({ avatar }).eq("id", user.id);
  if (error) {
    // 23514 = check violation: this code is live but the avatar migration has not run yet.
    const code: WelcomeErrorCode = error.code === "23514" ? "avatars_not_live" : "save_failed";
    redirect(stepUrl("you", next, code));
  }
  redirect(stepUrl("league", next));
}

/**
 * Step 4 exit: mark the player onboarded and send them on. A failed write never traps
 * the player; they get through to the same destination (the guard on /welcome also
 * lets an un-onboarded player out when the column cannot be read).
 */
export async function finishOnboarding(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const startLeague = formData.get("destination") === "league";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) console.error("Failed to mark onboarding finished", error);

  const destination = finishDestination({ next, startLeague, saved: !error });
  // Only a saved finish carries the marker, so the page it lands on reports welcome_finished once
  // and never for a failed write.
  redirect(error ? destination : markWelcomed(destination));
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isWeakPassword, passwordProblem } from "@/lib/auth/password";
import { rateLimit } from "@/lib/game/api";

/**
 * Set or change the signed-in player's password (also the last step of "Forgot password?",
 * whose link signs the player in first). The password is never logged or put in a URL.
 */
export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/password");

  const reset = formData.get("reset") === "1" ? "&reset=1" : "";
  const password = String(formData.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) redirect(`/account/password?error=${problem}${reset}`);
  if (!(await rateLimit(`pw-set:${user.id}`, 10, 300))) redirect(`/account/password?error=password_failed${reset}`);

  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "reauthentication_needed") {
    // "Secure password change" is on: the last sign-in is too old. Sign in again, then come back.
    await supabase.auth.signOut();
    redirect("/login?error=sign_in_again&next=%2Faccount%2Fpassword");
  }
  if (error) {
    if (isWeakPassword(error.message)) redirect(`/account/password?error=password_weak${reset}`);
    console.error("updatePassword failed", error.status, error.code);
    redirect(`/account/password?error=password_failed${reset}`);
  }
  redirect("/account?saved=password");
}

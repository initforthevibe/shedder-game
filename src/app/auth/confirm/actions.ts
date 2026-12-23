"use server";

import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { markJoined } from "@/lib/auth/onboarding";
import { signedInDestination } from "@/lib/auth/signedInDestination";
import { createClient } from "@/lib/supabase/server";

export async function verifyMagicLink(formData: FormData) {
  const token_hash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "") as EmailOtpType;
  // Untrusted: only ever passed through afterSignInPath, which validates it.
  const next = formData.get("next");
  if (!token_hash || !type) {
    redirect("/login?error=missing_token");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash });
  if (error) {
    redirect("/login?error=link_expired");
  }

  // A password-reset link signs the player in and then asks for the new password.
  if (type === "recovery") redirect("/account/password?reset=1");

  // redirect() throws by design, so it stays outside any try block.
  redirect(markJoined(await signedInDestination(supabase, data.user?.id, next, "verifyMagicLink")));
}

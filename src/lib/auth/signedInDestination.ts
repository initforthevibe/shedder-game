import type { SupabaseClient } from "@supabase/supabase-js";
import { creditReferralFromCookie } from "@/lib/invites/referralServer";
import { afterSignInPath } from "./onboarding";

/**
 * Where a player who just signed in goes (any method: magic link, password, passkey): new
 * players to /welcome, everyone else to `next`. Reads their own profiles.onboarded_at; any
 * failure counts as onboarded, so sign-in never breaks. The id comes from the session.
 */
export async function signedInDestination(
  supabase: SupabaseClient,
  userId: string | undefined,
  next: unknown,
  where: string,
): Promise<string> {
  let onboardedAt: string | null | undefined;
  let lookupFailed = true;
  let resolvedId: string | undefined;
  try {
    const id = userId ?? (await supabase.auth.getUser()).data.user?.id;
    resolvedId = id;
    if (id) {
      const { data: profile, error } = await supabase.from("profiles").select("onboarded_at").eq("id", id).maybeSingle();
      if (!error && profile) {
        onboardedAt = profile.onboarded_at as string | null;
        lookupFailed = false;
      } else {
        // Degrades to the destination; the log line is how a missed migration 0009 shows up.
        console.warn(`${where}: onboarded_at lookup failed, sending player to their destination`, error ? `${error.code}: ${error.message}` : "no profile row");
      }
    }
  } catch (caught) {
    console.warn(`${where}: onboarded_at lookup threw, sending player to their destination`, caught);
  }
  // A new account (welcome steps not finished) first becoming active: credit the player whose invite
  // link it came through, if the ref cookie is there (DEV-589). Silent whatever the cookie holds.
  if (!lookupFailed && (onboardedAt === null || onboardedAt === undefined) && resolvedId) {
    await creditReferralFromCookie(resolvedId);
  }
  return afterSignInPath({ onboardedAt, lookupFailed, next });
}

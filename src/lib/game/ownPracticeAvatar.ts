import { createClient } from "@/lib/supabase/client";
import { shownAvatar } from "@/lib/avatars";

/**
 * The signed-in player's own picture for practice games, or null when signed out or anything
 * fails. Reads the local session first (no request), so a signed-out visitor makes no network
 * call; a signed-in player makes one read of their own `profiles` row (world-readable columns).
 */
export async function loadOwnPracticeAvatar(): Promise<string | null> {
  try {
    const supabase = createClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const id = sessionData.session?.user.id;
    if (!id) return null;
    const { data } = await supabase
      .from("profiles")
      .select("id, avatar, avatar_upload_status, avatar_upload_token")
      .eq("id", id)
      .maybeSingle();
    return data ? shownAvatar(data) : null;
  } catch {
    return null;
  }
}

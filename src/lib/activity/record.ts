import { createClient } from "@/lib/supabase/client";
import type { ActivityMode } from "./mode";

/**
 * Tells the server that the signed-in player finished one practice or journey game (DEV-677). The
 * local session is read first (no request), so a signed-out player sends nothing at all. Only the
 * mode goes over the wire. Never throws and never blocks the game.
 */
export async function recordPlayActivity(mode: ActivityMode): Promise<void> {
  try {
    const { data } = await createClient().auth.getSession();
    if (!data.session?.user.id) return;
    await fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
      keepalive: true,
    });
  } catch {
    // counting must never break a game
  }
}

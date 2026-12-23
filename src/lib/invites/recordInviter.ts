import type { SupabaseClient } from "@supabase/supabase-js";
import { inviterFor } from "./inviterFor";

/**
 * Records the inviter of a player who has just been seated or has joined. Service client only.
 * Best effort: a failure is logged and never blocks the join. The row goes in `profile_invites`, a
 * server-only table (no browser policies; profiles is readable by every player, so the inviter must
 * not live there), and the insert ignores a duplicate, so a race cannot overwrite the first inviter.
 * No id leaves the server (nothing here is sent to analytics).
 */
export async function recordInviter(
  db: SupabaseClient,
  inviteeId: string,
  hostId: string | null | undefined,
  now: Date = new Date(),
): Promise<void> {
  try {
    if (!hostId || hostId === inviteeId) return;
    const { data: me, error } = await db
      .from("profiles")
      .select("created_at")
      .eq("id", inviteeId)
      .maybeSingle();
    if (error || !me) return;
    const { data: existing, error: existingErr } = await db
      .from("profile_invites")
      .select("inviter_id")
      .eq("invitee_id", inviteeId)
      .maybeSingle();
    if (existingErr) return;
    const inviter = inviterFor({
      inviteeId,
      hostId,
      inviteeCreatedAt: me.created_at,
      existingInviter: existing?.inviter_id ?? null,
      now,
    });
    if (!inviter) return;
    const { error: insertErr } = await db
      .from("profile_invites")
      .upsert({ invitee_id: inviteeId, inviter_id: inviter }, { onConflict: "invitee_id", ignoreDuplicates: true });
    if (insertErr) console.error("invite tracking: insert failed", insertErr);
  } catch (err) {
    console.error("invite tracking failed", err);
  }
}

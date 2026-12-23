import { NextResponse } from "next/server";
import { jsonError, createServiceClient } from "@/lib/game/api";

/**
 * Daily keepalive ping (vercel.json cron). Supabase pauses free-tier projects
 * after 7 days without database activity; one cheap query resets that timer.
 * Vercel invokes cron routes with `Authorization: Bearer ${CRON_SECRET}`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError(401, "Unauthorized");
  }

  const db = createServiceClient();
  const { count, error } = await db
    .from("profiles")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("Keepalive ping failed", error);
    return jsonError(500, "Keepalive ping failed");
  }

  // Prune stale rate-limit windows (RTE-001) so the table stays bounded.
  // Anything older than a day is well past every window we use.
  const dayAgo = Math.floor(Date.now() / 1000) - 86_400;
  const { error: pruneError } = await db
    .from("rate_limits")
    .delete()
    .lt("window_start", dayAgo);
  if (pruneError) console.error("rate_limits prune failed", pruneError);

  return NextResponse.json({ ok: true, profiles: count ?? 0 });
}

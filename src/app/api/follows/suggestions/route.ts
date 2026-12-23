import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadSuggestions } from "@/lib/follows/load";

/** Recent co-players you do not follow yet (DEV-580): up to 12, newest shared game first. Own data only. */
export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`follow-suggest:${user.id}`, 30, 60))) return jsonError(429, "slow down");

  const suggestions = await loadSuggestions(createServiceClient(), user.id);
  if (!suggestions) return jsonError(500, "could not load");
  return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "private, no-store" } });
}

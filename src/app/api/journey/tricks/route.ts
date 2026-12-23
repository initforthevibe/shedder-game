import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isChallenge } from "@/lib/journey/tricks";

// Merge by insertion only. Like Story wins, challenge completions are reported by the local engine.
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (request.headers.get("x-journey-account") !== user.id) return jsonError(409, "account changed");
  if (!(await rateLimit(`journey-tricks:${user.id}`, 60, 600))) return jsonError(429, "slow down");
  const earned: unknown = await request.json().catch(() => null);
  if (!Array.isArray(earned) || earned.length > 2 || !earned.every(isChallenge))
    return jsonError(422, "invalid Tricks");
  const db = createServiceClient();
  if (earned.length) {
    const { error } = await db.from("journey_tricks").upsert(
      [...new Set(earned)].map((trick) => ({ profile_id: user.id, trick })),
      { onConflict: "profile_id,trick", ignoreDuplicates: true },
    );
    if (error) return jsonError(500, "could not save Tricks");
  }
  const { data, error } = await db.from("journey_tricks").select("trick").eq("profile_id", user.id);
  if (error) return jsonError(500, "could not load Tricks");
  return NextResponse.json(data.map((row) => row.trick).filter(isChallenge), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

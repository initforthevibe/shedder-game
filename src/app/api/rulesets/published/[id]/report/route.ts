import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId } from "@/lib/game/savedRulesets";
import { getPublished } from "@/lib/game/publishedRulesets";

/**
 * Report a published ruleset (one report per player). At three reports the database hides it; the
 * owner is the moderator and flips `hidden` by hand. Idempotent.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`ruleset-report:${user.id}`, 20, 3600))) return jsonError(429, "too many reports, try again later");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");
  const row = await getPublished(db, id);
  if (!row || row.hidden) return jsonError(404, "ruleset not found");
  if (row.author_id === user.id) return jsonError(403, "you cannot report your own ruleset");

  const { error } = await db.from("published_ruleset_reports").insert({ ruleset_id: id, reporter_id: user.id });
  if (error && error.code !== "23505") {
    console.error("report failed", error);
    return jsonError(500, "failed to report the ruleset");
  }
  return NextResponse.json({ reported: true });
}

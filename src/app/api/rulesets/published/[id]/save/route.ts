import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId } from "@/lib/game/savedRulesets";
import { copyToAccount } from "@/lib/game/marketplace";
import { getPublished } from "@/lib/game/publishedRulesets";

/** Save a copy of a published ruleset into my account (counts against the saved cap). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`ruleset-save:${user.id}`, 20, 60))) return jsonError(429, "too many saves, try again in a minute");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");
  const row = await getPublished(db, id);
  if (!row || (row.hidden && row.author_id !== user.id)) return jsonError(404, "ruleset not found");

  const { count, error: countErr } = await db
    .from("saved_rulesets")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id);
  if (countErr) {
    console.error("save copy: count failed", countErr);
    return jsonError(500, "failed to save the ruleset");
  }
  const copy = copyToAccount(row, count ?? 0);
  if (!copy.ok) return jsonError(copy.status, copy.error);

  const { data, error } = await db
    .from("saved_rulesets")
    .insert({ owner_id: user.id, name: copy.name, ruleset: copy.ruleset })
    .select("id")
    .single();
  if (error || !data) {
    console.error("save copy: insert failed", error);
    return jsonError(500, "failed to save the ruleset");
  }
  return NextResponse.json({ ruleset: { id: data.id, name: copy.name, ruleset: copy.ruleset } }, { status: 201 });
}

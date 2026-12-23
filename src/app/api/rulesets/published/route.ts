import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, jsonError, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRulesetId, rowToSavedRuleset } from "@/lib/game/savedRulesets";
import { checkPublish, parseSort } from "@/lib/game/marketplace";
import { listMyPublished, listPublishedRulesets } from "@/lib/game/publishedRulesets";

/** Published rulesets: GET ?sort=popular|new. Signed-in players only. */
export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  const sort = parseSort(new URL(request.url).searchParams.get("sort"));
  const rulesets = await listPublishedRulesets(db, user.id, sort);
  if (!rulesets) return jsonError(500, "failed to load rulesets");
  return NextResponse.json({ sort, rulesets });
}

/**
 * Publish a copy of one of my saved rulesets: { savedRulesetId }. The published row has no link
 * back, so renaming or deleting the saved one never changes it.
 */
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`ruleset-publish:${user.id}`, 10, 3600))) {
    return jsonError(429, "too many tries, try again later");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const { savedRulesetId } = (body ?? {}) as Record<string, unknown>;
  if (!isRulesetId(savedRulesetId)) return jsonError(422, "savedRulesetId must be a ruleset id");

  const { data: row, error } = await db
    .from("saved_rulesets")
    .select("id, name, ruleset")
    .eq("id", savedRulesetId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("publish: saved ruleset load failed", error);
    return jsonError(500, "failed to publish the ruleset");
  }
  const saved = row ? rowToSavedRuleset(row) : null;
  if (!saved) return jsonError(404, "ruleset not found");

  const mine = await listMyPublished(db, user.id);
  if (!mine) return jsonError(500, "failed to publish the ruleset");
  const check = checkPublish(saved, mine);
  if (!check.ok) return jsonError(check.status, check.error);

  // The browser roles cannot insert into published_rulesets (migration 0019): the row is created
  // here, with the service role, only after the checks above (name guard, shape, per-player cap).
  const { data, error: insertErr } = await createServiceClient()
    .from("published_rulesets")
    .insert({ author_id: user.id, name: check.name, ruleset: check.ruleset })
    .select("id")
    .single();
  // The per-author cap trigger (P0001) fires when two publishes raced past the check above.
  if (insertErr?.code === "P0001") return jsonError(409, "too many published rulesets");
  if (insertErr || !data) {
    console.error("publish insert failed", insertErr);
    return jsonError(500, "failed to publish the ruleset");
  }
  return NextResponse.json({ published: { id: data.id, name: check.name, ruleset: check.ruleset, votes: 0, hidden: false } }, { status: 201 });
}
